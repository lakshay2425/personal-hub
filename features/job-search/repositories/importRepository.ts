import { InvalidBackupError } from "@/lib/export/validateBackup";

import {
  DEFAULT_CONTACTED_LEAD_STATUS,
  DEFAULT_CONTACTED_TRIGGER_STATUSES,
  DEFAULT_NEW_LEAD_STATUS,
  DEFAULT_TOUCHPOINT_STATUS,
  isLeadChannel,
  LEGACY_LEAD_CHANNEL,
  separateResponseFromStatus,
} from "../constants";
import { getDB } from "../db";
import {
  getFirstFollowUpDate,
  isCompletedFollowUpTouchpoint,
  isInitialSentMessage,
  isReplied,
  resolveFollowUpDelayDays,
} from "../lib/followUpScheduling";
import { backfillLeadProfileFields } from "../lib/leadProfileUtils";
import {
  createDefaultListSettings,
  withResponseStatusDefaults,
} from "./listSettingsRepository";
import {
  createJobSearchImportPlan,
  fingerprintImportSnapshot,
  getImportPlanItems,
  type ImportConflictChoice,
  type ImportPreviewItem,
  type ImportSnapshot,
  type JobSearchImportPlan,
} from "./importPreview";
import type {
  Achievement,
  Application,
  Company,
  CompanyContextPoint,
  JobSearchListSettings,
  LeadAction,
  LeadActionLead,
  Lead,
  LeadTalkingPoint,
  LeadTouchpoint,
  LegacyColdEmail,
  Template,
  WeeklyTargetSettings,
} from "../types";
import { createDefaultWeeklyTargetSettings } from "./weeklyTargetsRepository";

const CORE_ARRAYS = [
  "companies",
  "leads",
  "applications",
] as const;

export type JobSearchBackupPayload = {
  version: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  companies: Company[];
  leads: Lead[];
  applications: Application[];
  leadTouchpoints: LeadTouchpoint[];
  templates: Template[];
  achievements: Achievement[];
  leadActions: LeadAction[];
  leadActionLeads: LeadActionLead[];
  leadTalkingPoints: LeadTalkingPoint[];
  listSettings: JobSearchListSettings[];
  weeklyTargetSettings: WeeklyTargetSettings[];
};

function normalizeTemplateRef(value: unknown): number | null {
  return typeof value === "number" ? value : null;
}

function normalizeDateOnly(value: unknown): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day
    ? value
    : "";
}

function parseDateToTimestamp(dateStr: string, fallback: number): number {
  if (!dateStr?.trim()) return fallback;
  const parsed = new Date(dateStr);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed.getTime();
}

function mapLegacyColdEmailStatus(status: string): string {
  switch (status) {
    case "Draft":
      return "Draft";
    case "Sent":
      return "Sent";
    case "Replied":
    case "Positive Response":
      return "Replied";
    case "Rejected":
    case "Closed":
      return "Sent";
    default:
      return DEFAULT_TOUCHPOINT_STATUS;
  }
}

function normalizeLegacyLeadStatus(status: string): string {
  if (
    status === "Replied" ||
    status === "Inactive" ||
    status === "Contacted"
  ) {
    return DEFAULT_CONTACTED_LEAD_STATUS;
  }
  return DEFAULT_NEW_LEAD_STATUS;
}

function legacyColdEmailsToTouchpoints(
  coldEmails: LegacyColdEmail[],
  leadIds: Set<number>,
): LeadTouchpoint[] {
  const touchpoints: LeadTouchpoint[] = [];

  for (const coldEmail of coldEmails) {
    if (!coldEmail.leadId || !leadIds.has(coldEmail.leadId)) continue;

    const separated = separateResponseFromStatus(
      mapLegacyColdEmailStatus(coldEmail.status ?? ""),
      undefined,
    );

    touchpoints.push({
      leadId: coldEmail.leadId,
      channel: "Email",
      type: "Initial",
      status: separated.status,
      responseStatus: separated.responseStatus,
      templateId: normalizeTemplateRef(coldEmail.templateId),
      purpose: "",
      context: coldEmail.notes ?? "",
      occurredAt: parseDateToTimestamp(
        coldEmail.sentDate,
        coldEmail.createdAt ?? Date.now(),
      ),
      createdAt: coldEmail.createdAt ?? Date.now(),
    });
  }

  return touchpoints;
}

function assertCoreBackupShape(data: unknown): Record<string, unknown[]> {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new InvalidBackupError();
  }

  const record = data as Record<string, unknown>;
  const version = record.version;

  if (
    version !== 1 &&
    version !== 2 &&
    version !== 3 &&
    version !== 4 &&
    version !== 5 &&
    version !== 6 &&
    version !== 7 &&
    version !== 8 &&
    version !== 9 &&
    version !== 10
  ) {
    throw new InvalidBackupError();
  }

  for (const key of CORE_ARRAYS) {
    if (!Array.isArray(record[key])) {
      throw new InvalidBackupError();
    }
  }

  return Object.fromEntries(
    CORE_ARRAYS.map((key) => [key, record[key] as unknown[]]),
  );
}

function assertUniqueRecordIds(
  records: Array<{ id?: number }>,
): Set<number> {
  const ids = new Set<number>();
  for (const record of records) {
    if (!Number.isInteger(record.id) || ids.has(record.id!)) {
      throw new InvalidBackupError();
    }
    ids.add(record.id!);
  }
  return ids;
}

function assertOptionalUniqueRecordIds(records: Array<{ id?: number }>): void {
  const ids = new Set<number>();
  for (const record of records) {
    if (record.id === undefined) continue;
    if (!Number.isInteger(record.id) || ids.has(record.id)) {
      throw new InvalidBackupError();
    }
    ids.add(record.id);
  }
}

export function validateJobSearchBackup(data: unknown): JobSearchBackupPayload {
  const arrays = assertCoreBackupShape(data);
  const record = data as Record<string, unknown>;
  const backupVersion = record.version as number;
  const companies = (arrays.companies as Company[]).map((company) => {
    const contextPoints = company.contextPoints;
    if (
      contextPoints !== undefined &&
      (!Array.isArray(contextPoints) ||
      contextPoints.some(
        (point) =>
          !point ||
          typeof point !== "object" ||
          typeof point.text !== "string" ||
          !point.text.trim() ||
          !Number.isFinite(point.createdAt),
      ))
    ) {
      throw new InvalidBackupError();
    }
    return {
      ...company,
      linkedin: typeof company.linkedin === "string" ? company.linkedin : "",
      ...(contextPoints === undefined
        ? {}
        : {
            contextPoints: contextPoints.map((point: CompanyContextPoint) => ({
              text: point.text.trim(),
              createdAt: point.createdAt,
            })),
          }),
    };
  });
  const companyIds = assertUniqueRecordIds(companies);
  const applications = arrays.applications as Application[];
  if (applications.some((application) => !companyIds.has(application.companyId))) {
    throw new InvalidBackupError();
  }
  const templates = Array.isArray(record.templates)
    ? (record.templates as Template[])
    : [];
  assertOptionalUniqueRecordIds(templates);
  const achievements = Array.isArray(record.achievements)
    ? (record.achievements as Achievement[]).filter((achievement) =>
        achievement &&
        typeof achievement.title === "string" &&
        typeof achievement.conciseVersion === "string" &&
        typeof achievement.detailedVersion === "string" &&
        typeof achievement.createdAt === "number" &&
        typeof achievement.updatedAt === "number",
      )
    : [];
  if (
    backupVersion >= 9 &&
    (!Array.isArray(record.leadActions) ||
      !Array.isArray(record.leadActionLeads))
  ) {
    throw new InvalidBackupError();
  }
  const leadActions =
    backupVersion >= 9
      ? (record.leadActions as LeadAction[])
      : [];
  if (
    leadActions.some(
      (action) => !action || typeof action !== "object" || Array.isArray(action),
    )
  ) {
    throw new InvalidBackupError();
  }
  const leadActionIds = assertUniqueRecordIds(leadActions);
  if (
    leadActions.some(
      (action) =>
        !action ||
        typeof action.title !== "string" ||
        !action.title.trim() ||
        typeof action.details !== "string" ||
        !Number.isFinite(action.createdAt) ||
        !Number.isFinite(action.updatedAt),
    )
  ) {
    throw new InvalidBackupError();
  }

  const normalizedLeads = (arrays.leads as Lead[]).map((lead) => {
    const channel = isLeadChannel(lead.channel)
      ? lead.channel
      : LEGACY_LEAD_CHANNEL;

    const leadWithoutFollowUps = { ...lead } as Lead & {
      type?: string;
      firstFollowUpDate?: string | null;
      secondFollowUpDate?: string | null;
      followUpTemplateId?: number | null;
    };
    delete leadWithoutFollowUps.type;
    delete leadWithoutFollowUps.firstFollowUpDate;
    delete leadWithoutFollowUps.secondFollowUpDate;
    delete leadWithoutFollowUps.followUpTemplateId;

    return backfillLeadProfileFields({
      ...leadWithoutFollowUps,
      channel,
      status:
        backupVersion < 7
          ? normalizeLegacyLeadStatus(lead.status ?? DEFAULT_NEW_LEAD_STATUS)
          : typeof lead.status === "string" && lead.status.trim()
            ? lead.status.trim()
            : DEFAULT_NEW_LEAD_STATUS,
      contactNumber: typeof lead.contactNumber === "string" ? lead.contactNumber : "",
      xProfile: lead.xProfile ?? "",
      isAlumni: lead.isAlumni === true,
      nextFollowUpDate: normalizeDateOnly(lead.nextFollowUpDate),
      scheduledFirstFollowUpDate: normalizeDateOnly(lead.scheduledFirstFollowUpDate),
      scheduledFirstFollowUpTouchpointId: Number.isInteger(lead.scheduledFirstFollowUpTouchpointId)
        ? lead.scheduledFirstFollowUpTouchpointId
        : undefined,
      followUpDelayDays: Number.isInteger(lead.followUpDelayDays) && (lead.followUpDelayDays ?? 0) >= 1 && (lead.followUpDelayDays ?? 0) <= 365
        ? lead.followUpDelayDays
        : undefined,
    });
  });

  const leadIdsFromBackup = assertUniqueRecordIds(normalizedLeads);
  if (normalizedLeads.some((lead) => !companyIds.has(lead.companyId))) {
    throw new InvalidBackupError();
  }

  const leadIds = new Set(
    normalizedLeads
      .map((lead) => lead.id)
      .filter((id): id is number => id !== undefined),
  );
  if (
    backupVersion >= 10 &&
    !Array.isArray(record.leadTalkingPoints)
  ) {
    throw new InvalidBackupError();
  }
  const rawTalkingPoints =
    backupVersion >= 10
      ? (record.leadTalkingPoints as LeadTalkingPoint[])
      : [];
  if (
    rawTalkingPoints.some(
      (point) => !point || typeof point !== "object" || Array.isArray(point),
    )
  ) {
    throw new InvalidBackupError();
  }
  assertOptionalUniqueRecordIds(rawTalkingPoints);
  const leadTalkingPoints = rawTalkingPoints.map((point) => {
    if (
      !Number.isInteger(point.leadId) ||
      !leadIdsFromBackup.has(point.leadId) ||
      typeof point.text !== "string" ||
      !point.text.trim() ||
      !Number.isFinite(point.createdAt) ||
      !Number.isFinite(point.updatedAt)
    ) {
      throw new InvalidBackupError();
    }

    return {
      ...point,
      text: point.text.trim(),
    };
  });

  const legacyColdEmails = Array.isArray(record.coldEmails)
    ? (record.coldEmails as LegacyColdEmail[])
    : [];

  const importedTouchpoints = Array.isArray(record.leadTouchpoints)
    ? (record.leadTouchpoints as LeadTouchpoint[]).map((touchpoint) => {
        const separated = separateResponseFromStatus(
          touchpoint.status,
          touchpoint.responseStatus,
        );
        return {
          ...touchpoint,
          channel: isLeadChannel(touchpoint.channel)
            ? touchpoint.channel
            : LEGACY_LEAD_CHANNEL,
          type: touchpoint.type?.trim() || "Other",
          status: separated.status,
          responseStatus: separated.responseStatus,
          templateId: normalizeTemplateRef(touchpoint.templateId),
          context: touchpoint.context ?? "",
          purpose: touchpoint.purpose ?? "",
        };
      })
    : [];

  const migratedTouchpoints =
    importedTouchpoints.length > 0
      ? importedTouchpoints
      : legacyColdEmailsToTouchpoints(legacyColdEmails, leadIds);
  assertOptionalUniqueRecordIds(migratedTouchpoints);
  if (migratedTouchpoints.some((touchpoint) => !leadIdsFromBackup.has(touchpoint.leadId))) {
    throw new InvalidBackupError();
  }
  const templateIds = new Set(
    templates
      .map((template) => template.id)
      .filter((id): id is number => Number.isInteger(id)),
  );
  if (
    migratedTouchpoints.some(
      (touchpoint) =>
        touchpoint.templateId !== null &&
        !templateIds.has(touchpoint.templateId),
    )
  ) {
    throw new InvalidBackupError();
  }
  const touchpointIds = new Set(
    migratedTouchpoints
      .map((touchpoint) => touchpoint.id)
      .filter((id): id is number => Number.isInteger(id)),
  );
  if (
    normalizedLeads.some(
      (lead) =>
        lead.scheduledFirstFollowUpTouchpointId !== undefined &&
        !touchpointIds.has(lead.scheduledFirstFollowUpTouchpointId),
    )
  ) {
    throw new InvalidBackupError();
  }

  const actionStatuses = new Set([
    "open",
    "inProgress",
    "done",
    "cancelled",
  ]);
  const rawActionLinks =
    backupVersion >= 9
      ? (record.leadActionLeads as LeadActionLead[])
      : [];
  if (
    rawActionLinks.some(
      (link) => !link || typeof link !== "object" || Array.isArray(link),
    )
  ) {
    throw new InvalidBackupError();
  }
  assertOptionalUniqueRecordIds(rawActionLinks);
  const actionLeadIdentities = new Set<string>();
  const leadActionLeads = rawActionLinks.map((link) => {
    if (
      !link ||
      !Number.isInteger(link.actionId) ||
      !leadActionIds.has(link.actionId) ||
      !Number.isInteger(link.leadId) ||
      !leadIdsFromBackup.has(link.leadId) ||
      !actionStatuses.has(link.status) ||
      !Number.isFinite(link.createdAt) ||
      !Number.isFinite(link.updatedAt)
    ) {
      throw new InvalidBackupError();
    }
    const identity = `${link.actionId}:${link.leadId}`;
    if (actionLeadIdentities.has(identity)) {
      throw new InvalidBackupError();
    }
    actionLeadIdentities.add(identity);
    const sourceTouchpointId =
      link.sourceTouchpointId === undefined
        ? null
        : link.sourceTouchpointId;
    if (
      sourceTouchpointId !== null &&
      (!Number.isInteger(sourceTouchpointId) ||
        !touchpointIds.has(sourceTouchpointId) ||
        migratedTouchpoints.find(
          (touchpoint) => touchpoint.id === sourceTouchpointId,
        )?.leadId !== link.leadId)
    ) {
      throw new InvalidBackupError();
    }
    return {
      ...link,
      sourceTouchpointId,
      dueDate: normalizeDateOnly(link.dueDate),
      completedAt:
        link.status === "done"
          ? Number.isFinite(link.completedAt)
            ? link.completedAt
            : link.updatedAt
          : null,
    };
  });
  if (leadActions.some((action) => action.id === undefined)) {
    throw new InvalidBackupError();
  }

  let leadsWithStatus = normalizedLeads;
  if (backupVersion < 7) {
    const contactedLeadIds = new Set<number>();
    for (const touchpoint of migratedTouchpoints) {
      if (DEFAULT_CONTACTED_TRIGGER_STATUSES.includes(touchpoint.status)) {
        contactedLeadIds.add(touchpoint.leadId);
      }
    }
    leadsWithStatus = normalizedLeads.map((lead) =>
      lead.id !== undefined && contactedLeadIds.has(lead.id)
        ? { ...lead, status: DEFAULT_CONTACTED_LEAD_STATUS }
        : lead,
    );
  }

  const listSettings = (
    Array.isArray(record.listSettings) && record.listSettings.length > 0
      ? (record.listSettings as JobSearchListSettings[])
      : [createDefaultListSettings()]
  ).map(withResponseStatusDefaults);
  const weeklyTargetSettings =
    Array.isArray(record.weeklyTargetSettings) &&
    record.weeklyTargetSettings.length > 0
      ? (record.weeklyTargetSettings as WeeklyTargetSettings[])
      : [createDefaultWeeklyTargetSettings()];

  return {
    version: 10,
    companies,
    leads: leadsWithStatus,
    applications,
    leadTouchpoints: migratedTouchpoints,
    templates,
    achievements,
    leadActions,
    leadActionLeads,
    leadTalkingPoints,
    listSettings,
    weeklyTargetSettings,
  };
}

function normalizedText(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

async function loadImportSnapshot(
  payload: JobSearchBackupPayload,
): Promise<ImportSnapshot> {
  const db = getDB();
  const companies = await db.companies.toArray();
  const importedCompanyNames = new Set(
    payload.companies.map((company) => normalizedText(company.companyName)),
  );
  const relevantCompanyIds = companies
    .filter((company) => importedCompanyNames.has(normalizedText(company.companyName)))
    .map((company) => company.id)
    .filter((id): id is number => id !== undefined);

  const [leads, applications] = relevantCompanyIds.length
    ? await Promise.all([
        db.leads.where("companyId").anyOf(relevantCompanyIds).toArray(),
        db.applications.where("companyId").anyOf(relevantCompanyIds).toArray(),
      ])
    : [[], []];

  const importedLeadNamesByCompany = new Map<number, Set<string>>();
  for (const lead of payload.leads) {
    const company = payload.companies.find(
      (candidate) => candidate.id === lead.companyId,
    );
    if (!company) continue;
    const companyName = normalizedText(company.companyName);
    for (const localCompany of companies) {
      if (normalizedText(localCompany.companyName) !== companyName || localCompany.id === undefined) {
        continue;
      }
      const names = importedLeadNamesByCompany.get(localCompany.id) ?? new Set<string>();
      names.add(normalizedText(lead.name));
      importedLeadNamesByCompany.set(localCompany.id, names);
    }
  }

  const matchingLeadIds = leads
    .filter((lead) =>
      lead.id !== undefined &&
      importedLeadNamesByCompany
        .get(lead.companyId)
        ?.has(normalizedText(lead.name)),
    )
    .map((lead) => lead.id!);
  const [touchpoints, talkingPoints] = matchingLeadIds.length
    ? await Promise.all([
        db.leadTouchpoints.where("leadId").anyOf(matchingLeadIds).toArray(),
        db.leadTalkingPoints.where("leadId").anyOf(matchingLeadIds).toArray(),
      ])
    : [[], []];
  const [
    templates,
    achievements,
    leadActions,
    leadActionLeads,
    storedSettings,
  ] = await Promise.all([
    db.templates.toArray(),
    db.achievements.toArray(),
    db.leadActions.toArray(),
    db.leadActionLeads.toArray(),
    db.listSettings.get(1),
  ]);

  return {
    companies,
    leads,
    applications,
    touchpoints,
    templates,
    achievements,
    leadActions,
    leadActionLeads,
    talkingPoints,
    listSettings: storedSettings ?? createDefaultListSettings(),
  };
}

export async function prepareJobSearchImport(
  payload: JobSearchBackupPayload,
): Promise<JobSearchImportPlan> {
  const db = getDB();
  return db.transaction(
    "r",
    [
      db.companies,
      db.leads,
      db.applications,
      db.leadTouchpoints,
      db.templates,
      db.achievements,
      db.leadActions,
      db.leadActionLeads,
      db.leadTalkingPoints,
      db.listSettings,
    ],
    async () =>
      createJobSearchImportPlan(
        payload,
        await loadImportSnapshot(payload),
      ),
  );
}

export class StaleJobSearchImportPlanError extends Error {
  constructor() {
    super("Job Search data changed after the import preview was created.");
    this.name = "StaleJobSearchImportPlanError";
  }
}

export class IncompleteJobSearchImportDecisionsError extends Error {
  constructor() {
    super("Choose how to resolve every import conflict before continuing.");
    this.name = "IncompleteJobSearchImportDecisionsError";
  }
}

type ImportDecisions = Record<string, ImportConflictChoice>;

function withoutId<T extends { id?: number }>(record: T): Omit<T, "id"> {
  const copy = { ...record };
  delete copy.id;
  return copy;
}

function targetId<T>(
  item: ImportPreviewItem<T>,
  insertedIds: Map<string, number>,
): number | undefined {
  return item.existingId ?? (item.targetKey ? insertedIds.get(item.targetKey) : undefined);
}

function selectedChoice(
  item: ImportPreviewItem<unknown>,
  decisions: ImportDecisions,
): ImportConflictChoice {
  const choice = decisions[item.key];
  if (
    item.classification === "conflict" &&
    choice !== "keep-local" &&
    choice !== "use-imported"
  ) {
    throw new IncompleteJobSearchImportDecisionsError();
  }
  return choice ?? "keep-local";
}

function recordWithId<T extends { id?: number }>(
  record: T,
  id: number,
  createdAt: number,
): T {
  return { ...record, id, createdAt };
}

function remapTouchpoint(
  touchpoint: LeadTouchpoint,
  leadIdByBackupId: Map<number, number>,
  templateIdByBackupId: Map<number, number>,
): Omit<LeadTouchpoint, "id"> {
  const leadId = leadIdByBackupId.get(touchpoint.leadId);
  if (leadId === undefined) {
    throw new InvalidBackupError();
  }
  const record = withoutId(touchpoint);
  return {
    ...record,
    leadId,
    templateId:
      touchpoint.templateId === null
        ? null
        : templateIdByBackupId.get(touchpoint.templateId) ?? null,
  };
}

export async function importJobSearchData(
  plan: JobSearchImportPlan,
  decisions: ImportDecisions,
): Promise<void> {
  for (const item of getImportPlanItems(plan)) {
    if (item.classification === "conflict" && !decisions[item.key]) {
      throw new IncompleteJobSearchImportDecisionsError();
    }
  }

  const db = getDB();
  await db.transaction(
    "rw",
    [
      db.companies,
      db.leads,
      db.applications,
      db.leadTouchpoints,
      db.templates,
      db.achievements,
      db.leadActions,
      db.leadActionLeads,
      db.leadTalkingPoints,
      db.listSettings,
    ],
    async () => {
      const currentSnapshot = await loadImportSnapshot(plan.payload);
      if (
        fingerprintImportSnapshot(currentSnapshot) !==
        plan.snapshotFingerprint
      ) {
        throw new StaleJobSearchImportPlanError();
      }

      const companyIdByBackupId = new Map<number, number>();
      const companyInsertIds = new Map<string, number>();
      for (const item of plan.companies) {
        let id = targetId(item, companyInsertIds);
        const choice = selectedChoice(item, decisions);
        if (item.classification === "new") {
          id = await db.companies.add({
            ...withoutId(item.incoming),
            contextPoints: item.incoming.contextPoints ?? [],
          });
        } else if (item.classification === "conflict" && choice === "use-imported") {
          if (id === undefined) throw new InvalidBackupError();
          const existing = await db.companies.get(id);
          if (!existing) throw new StaleJobSearchImportPlanError();
          await db.companies.put(
            {
              ...recordWithId(item.incoming, id, existing.createdAt),
              contextPoints:
                item.incoming.contextPoints ?? existing.contextPoints ?? [],
              updatedAt: Date.now(),
            },
          );
        }
        if (id === undefined || !item.targetKey) throw new InvalidBackupError();
        companyInsertIds.set(item.targetKey, id);
        if (item.sourceId !== undefined) companyIdByBackupId.set(item.sourceId, id);
      }

      const leadIdByBackupId = new Map<number, number>();
      const leadInsertIds = new Map<string, number>();
      const importedLeadScheduleRows: Array<{
        leadId: number;
        sourceTouchpointId?: number;
        date: string;
      }> = [];
      for (const item of plan.leads) {
        const companyId = companyIdByBackupId.get(item.incoming.companyId);
        if (companyId === undefined || !item.targetKey) {
          throw new InvalidBackupError();
        }
        let id = targetId(item, leadInsertIds);
        const choice = selectedChoice(item, decisions);
        if (item.classification === "new") {
          id = await db.leads.add({
            ...withoutId(item.incoming),
            companyId,
            scheduledFirstFollowUpDate: "",
            scheduledFirstFollowUpTouchpointId: undefined,
          });
        } else if (item.classification === "conflict" && choice === "use-imported") {
          if (id === undefined) throw new InvalidBackupError();
          const existing = await db.leads.get(id);
          if (!existing) throw new StaleJobSearchImportPlanError();
          await db.leads.put({
            ...item.incoming,
            id,
            companyId,
            createdAt: existing.createdAt,
            scheduledFirstFollowUpDate: "",
            scheduledFirstFollowUpTouchpointId: undefined,
          });
        }
        if (id === undefined) throw new InvalidBackupError();
        leadInsertIds.set(item.targetKey, id);
        if (item.sourceId !== undefined) {
          leadIdByBackupId.set(item.sourceId, id);
        }
        if (
          item.classification === "new" ||
          (item.classification === "conflict" && choice === "use-imported")
        ) {
          importedLeadScheduleRows.push({
            leadId: id,
            sourceTouchpointId: item.incoming.scheduledFirstFollowUpTouchpointId,
            date: item.incoming.scheduledFirstFollowUpDate ?? "",
          });
        }
      }

      const applicationInsertIds = new Map<string, number>();
      for (const item of plan.applications) {
        const companyId = companyIdByBackupId.get(item.incoming.companyId);
        if (companyId === undefined || !item.targetKey) {
          throw new InvalidBackupError();
        }
        let id = targetId(item, applicationInsertIds);
        const choice = selectedChoice(item, decisions);
        if (item.classification === "new") {
          id = await db.applications.add({
            ...withoutId(item.incoming),
            companyId,
          });
        } else if (item.classification === "conflict" && choice === "use-imported") {
          if (id === undefined) throw new InvalidBackupError();
          const existing = await db.applications.get(id);
          if (!existing) throw new StaleJobSearchImportPlanError();
          await db.applications.put({
            ...item.incoming,
            id,
            companyId,
            createdAt: existing.createdAt,
          });
        }
        if (id === undefined) throw new InvalidBackupError();
        applicationInsertIds.set(item.targetKey, id);
      }

      const templateIdByBackupId = new Map<number, number>();
      const templateInsertIds = new Map<string, number>();
      for (const item of plan.templates) {
        let id = targetId(item, templateInsertIds);
        const choice = selectedChoice(item, decisions);
        if (item.classification === "new") {
          id = await db.templates.add(withoutId(item.incoming));
        } else if (item.classification === "conflict" && choice === "use-imported") {
          if (id === undefined) throw new InvalidBackupError();
          const existing = await db.templates.get(id);
          if (!existing) throw new StaleJobSearchImportPlanError();
          await db.templates.put({
            ...item.incoming,
            id,
            createdAt: existing.createdAt,
            updatedAt: Date.now(),
          });
        }
        if (id === undefined || !item.targetKey) throw new InvalidBackupError();
        templateInsertIds.set(item.targetKey, id);
        if (item.sourceId !== undefined) {
          templateIdByBackupId.set(item.sourceId, id);
        }
      }

      const achievementInsertIds = new Map<string, number>();
      for (const item of plan.achievements) {
        let id = targetId(item, achievementInsertIds);
        const choice = selectedChoice(item, decisions);
        if (item.classification === "new") {
          id = await db.achievements.add(withoutId(item.incoming));
        } else if (item.classification === "conflict" && choice === "use-imported") {
          if (id === undefined) throw new InvalidBackupError();
          const existing = await db.achievements.get(id);
          if (!existing) throw new StaleJobSearchImportPlanError();
          await db.achievements.put({
            ...item.incoming,
            id,
            createdAt: existing.createdAt,
            updatedAt: Date.now(),
          });
        }
        if (id === undefined || !item.targetKey) throw new InvalidBackupError();
        achievementInsertIds.set(item.targetKey, id);
      }

      const touchpointIdByBackupId = new Map<number, number>();
      const touchpointInsertIds = new Map<string, number>();
      const changedTouchpoints: Array<{
        touchpoint: LeadTouchpoint;
        id: number;
      }> = [];
      for (const item of [...plan.touchpoints].sort(
        (a, b) => a.incoming.occurredAt - b.incoming.occurredAt,
      )) {
        const mapped = remapTouchpoint(
          item.incoming,
          leadIdByBackupId,
          templateIdByBackupId,
        );
        let id = targetId(item, touchpointInsertIds);
        const choice = selectedChoice(item, decisions);
        if (item.classification === "new") {
          const insertedId = await db.leadTouchpoints.add(mapped);
          if (typeof insertedId !== "number") throw new InvalidBackupError();
          id = insertedId;
          changedTouchpoints.push({
            touchpoint: { ...mapped, id: insertedId },
            id: insertedId,
          });
        } else if (item.classification === "conflict" && choice === "use-imported") {
          if (id === undefined) throw new InvalidBackupError();
          const existing = await db.leadTouchpoints.get(id);
          if (!existing) throw new StaleJobSearchImportPlanError();
          await db.leadTouchpoints.put({
            ...mapped,
            id,
            createdAt: existing.createdAt,
          });
          changedTouchpoints.push({
            touchpoint: { ...mapped, id, createdAt: existing.createdAt },
            id,
          });
        }
        if (id === undefined || !item.targetKey) throw new InvalidBackupError();
        touchpointInsertIds.set(item.targetKey, id);
        if (item.sourceId !== undefined) {
          touchpointIdByBackupId.set(item.sourceId, id);
        }
      }

      const talkingPointInsertIds = new Map<string, number>();
      for (const item of plan.talkingPoints) {
        const leadId = leadIdByBackupId.get(item.incoming.leadId);
        if (leadId === undefined || !item.targetKey) {
          throw new InvalidBackupError();
        }

        let id = targetId(item, talkingPointInsertIds);
        const choice = selectedChoice(item, decisions);
        if (item.classification === "new") {
          id = await db.leadTalkingPoints.add({
            ...withoutId(item.incoming),
            leadId,
          });
        } else if (
          item.classification === "conflict" &&
          choice === "use-imported"
        ) {
          if (id === undefined) throw new InvalidBackupError();
          const existing = await db.leadTalkingPoints.get(id);
          if (!existing) throw new StaleJobSearchImportPlanError();
          await db.leadTalkingPoints.put({
            ...item.incoming,
            id,
            leadId,
            createdAt: existing.createdAt,
            updatedAt: Date.now(),
          });
        }
        if (id === undefined) throw new InvalidBackupError();
        talkingPointInsertIds.set(item.targetKey, id);
      }

      const actionIdByBackupId = new Map<number, number>();
      const actionInsertIds = new Map<string, number>();
      for (const item of plan.actions) {
        let id = targetId(item, actionInsertIds);
        const choice = selectedChoice(item, decisions);
        if (item.classification === "new") {
          id = await db.leadActions.add(withoutId(item.incoming));
        } else if (
          item.classification === "conflict" &&
          choice === "use-imported"
        ) {
          if (id === undefined) throw new InvalidBackupError();
          const existing = await db.leadActions.get(id);
          if (!existing) throw new StaleJobSearchImportPlanError();
          await db.leadActions.put({
            ...item.incoming,
            id,
            createdAt: existing.createdAt,
            updatedAt: Date.now(),
          });
        }
        if (id === undefined || !item.targetKey) {
          throw new InvalidBackupError();
        }
        actionInsertIds.set(item.targetKey, id);
        if (item.sourceId !== undefined) {
          actionIdByBackupId.set(item.sourceId, id);
        }
      }

      const actionLinkInsertIds = new Map<string, number>();
      for (const item of plan.actionLinks) {
        const actionId = actionIdByBackupId.get(item.incoming.actionId);
        const leadId = leadIdByBackupId.get(item.incoming.leadId);
        const sourceTouchpointId =
          item.incoming.sourceTouchpointId === null
            ? null
            : touchpointIdByBackupId.get(item.incoming.sourceTouchpointId);
        if (
          actionId === undefined ||
          leadId === undefined ||
          (item.incoming.sourceTouchpointId !== null &&
            sourceTouchpointId === undefined)
        ) {
          throw new InvalidBackupError();
        }
        const mapped: Omit<LeadActionLead, "id"> = {
          ...withoutId(item.incoming),
          actionId,
          leadId,
          sourceTouchpointId: sourceTouchpointId ?? null,
        };
        let id = targetId(item, actionLinkInsertIds);
        const choice = selectedChoice(item, decisions);
        if (item.classification === "new") {
          id = await db.leadActionLeads.add(mapped);
        } else if (
          item.classification === "conflict" &&
          choice === "use-imported"
        ) {
          if (id === undefined) throw new InvalidBackupError();
          const existing = await db.leadActionLeads.get(id);
          if (!existing) throw new StaleJobSearchImportPlanError();
          await db.leadActionLeads.put({
            ...mapped,
            id,
            createdAt: existing.createdAt,
            updatedAt: Date.now(),
          });
        }
        if (id === undefined || !item.targetKey) {
          throw new InvalidBackupError();
        }
        actionLinkInsertIds.set(item.targetKey, id);
      }

      const settings = withResponseStatusDefaults(
        (await db.listSettings.get(1)) ?? createDefaultListSettings(),
      );
      const affectedLeadIds = new Set<number>();
      for (const { touchpoint, id } of changedTouchpoints) {
        affectedLeadIds.add(touchpoint.leadId);
        const lead = await db.leads.get(touchpoint.leadId);
        if (!lead) throw new InvalidBackupError();
        if (isInitialSentMessage(touchpoint) && !isReplied(touchpoint)) {
          const delay = resolveFollowUpDelayDays(
            lead,
            settings.followUpDelayDays,
          );
          await db.leads.update(touchpoint.leadId, {
            nextFollowUpDate: "",
            scheduledFirstFollowUpDate: getFirstFollowUpDate(
              touchpoint.occurredAt,
              delay,
            ),
            scheduledFirstFollowUpTouchpointId: id,
          });
        } else if (isCompletedFollowUpTouchpoint(touchpoint)) {
          await db.leads.update(touchpoint.leadId, {
            scheduledFirstFollowUpDate: "",
            scheduledFirstFollowUpTouchpointId: undefined,
          });
        }
      }

      for (const schedule of importedLeadScheduleRows) {
        if (schedule.sourceTouchpointId === undefined) continue;
        const mappedTouchpointId = touchpointIdByBackupId.get(
          schedule.sourceTouchpointId,
        );
        if (mappedTouchpointId !== undefined) {
          await db.leads.update(schedule.leadId, {
            scheduledFirstFollowUpDate: schedule.date,
            scheduledFirstFollowUpTouchpointId: mappedTouchpointId,
          });
        }
      }

      for (const leadId of affectedLeadIds) {
        const touchpoints = await db.leadTouchpoints
          .where("leadId")
          .equals(leadId)
          .toArray();
        const hasContactedTrigger = touchpoints.some((touchpoint) =>
          settings.contactedTriggerStatuses.includes(touchpoint.status),
        );
        await db.leads.update(leadId, {
          status: hasContactedTrigger
            ? settings.contactedLeadStatus
            : settings.newLeadStatus,
        });
      }
    },
  );
}
