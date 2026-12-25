import type {
  Achievement,
  Application,
  Company,
  LeadAction,
  LeadActionLead,
  Lead,
  LeadTalkingPoint,
  LeadTouchpoint,
  Template,
} from "../types";
import type { JobSearchBackupPayload } from "./importRepository";

export type ImportSection =
  | "companies"
  | "leads"
  | "applications"
  | "touchpoints"
  | "templates"
  | "achievements"
  | "actions"
  | "actionLinks"
  | "talkingPoints";

export type ImportClassification = "existing" | "new" | "conflict";
export type ImportConflictChoice = "keep-local" | "use-imported";

export interface FieldDifference {
  field: string;
  existing: string;
  imported: string;
}

export interface ImportPreviewItem<T> {
  key: string;
  sourceId?: number;
  classification: ImportClassification;
  incoming: T;
  existing?: T;
  existingId?: number;
  targetKey?: string;
  summary: string;
  relationship?: string;
  differences: FieldDifference[];
}

export interface ImportSnapshot {
  companies: Company[];
  leads: Lead[];
  applications: Application[];
  touchpoints: LeadTouchpoint[];
  templates: Template[];
  achievements: Achievement[];
  leadActions: LeadAction[];
  leadActionLeads: LeadActionLead[];
  talkingPoints: LeadTalkingPoint[];
  listSettings: unknown;
}

export interface JobSearchImportPlan {
  payload: JobSearchBackupPayload;
  snapshotFingerprint: string;
  companies: ImportPreviewItem<Company>[];
  leads: ImportPreviewItem<Lead>[];
  applications: ImportPreviewItem<Application>[];
  touchpoints: ImportPreviewItem<LeadTouchpoint>[];
  templates: ImportPreviewItem<Template>[];
  achievements: ImportPreviewItem<Achievement>[];
  actions: ImportPreviewItem<LeadAction>[];
  actionLinks: ImportPreviewItem<LeadActionLead>[];
  talkingPoints: ImportPreviewItem<LeadTalkingPoint>[];
}

type EntityTarget = { key: string; localId?: number };

export class AmbiguousJobSearchMatchError extends Error {
  constructor(entity: string, identity: string) {
    super(
      `More than one local ${entity} matches "${identity}". Resolve the duplicate records before importing.`,
    );
    this.name = "AmbiguousJobSearchMatchError";
  }
}

function uniqueLocalMatch<T>(
  matches: T[],
  entity: string,
  identity: string,
): T | undefined {
  if (matches.length > 1) {
    throw new AmbiguousJobSearchMatchError(entity, identity);
  }
  return matches[0];
}

function normalizeText(value: unknown): string {
  return typeof value === "string"
    ? value.trim().replace(/\s+/g, " ").toLocaleLowerCase()
    : "";
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "undefined";
}

export function fingerprintImportSnapshot(snapshot: ImportSnapshot): string {
  return stableStringify(snapshot);
}

function valueForComparison(value: unknown): string {
  if (typeof value === "string") return value.trim().replace(/\s+/g, " ");
  return stableStringify(value);
}

function differences(
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>,
  fields: string[],
): FieldDifference[] {
  return fields.flatMap((field) => {
    if (!(field in incoming)) return [];
    const existingValue = existing[field];
    const importedValue = incoming[field];
    if (valueForComparison(existingValue) === valueForComparison(importedValue)) {
      return [];
    }

    return [{
      field,
      existing: displayValue(existingValue),
      imported: displayValue(importedValue),
    }];
  });
}

function displayValue(value: unknown): string {
  if (value === undefined || value === null || value === "") return "(empty)";
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

function makeItem<T>(
  section: ImportSection,
  index: number,
  incoming: T,
  sourceId: number | undefined,
  summary: string,
  existing: T | undefined,
  existingId: number | undefined,
  differencesFound: FieldDifference[],
  relationship?: string,
  targetKey?: string,
): ImportPreviewItem<T> {
  return {
    key: `${section}:${sourceId ?? "no-id"}:${index}`,
    sourceId,
    classification: !existing
      ? "new"
      : differencesFound.length > 0
        ? "conflict"
        : "existing",
    incoming,
    existing,
    existingId,
    targetKey,
    summary,
    relationship,
    differences: differencesFound,
  };
}

function companyFields(company: Company): Record<string, unknown> {
  return {
    companyName: company.companyName,
    sector: company.sector,
    website: company.website,
    linkedin: company.linkedin,
    notes: company.notes,
    ...(company.contextPoints === undefined
      ? {}
      : { contextPoints: company.contextPoints }),
  };
}

function leadFields(lead: Lead): Record<string, unknown> {
  const fields: Record<string, unknown> = { ...lead };
  delete fields.id;
  delete fields.companyId;
  delete fields.createdAt;
  return fields;
}

function applicationFields(application: Application): Record<string, unknown> {
  const fields: Record<string, unknown> = { ...application };
  delete fields.id;
  delete fields.companyId;
  delete fields.createdAt;
  return fields;
}

function touchpointFields(
  touchpoint: LeadTouchpoint,
  templateTargetKey: string,
): Record<string, unknown> {
  return {
    channel: touchpoint.channel,
    type: touchpoint.type,
    purpose: touchpoint.purpose ?? "",
    status: touchpoint.status,
    responseStatus: touchpoint.responseStatus ?? "",
    templateTargetKey,
    context: touchpoint.context,
    occurredAt: touchpoint.occurredAt,
  };
}

function templateFields(template: Template): Record<string, unknown> {
  return {
    type: template.type,
    title: template.title,
    subject: template.subject,
    body: template.body,
    notes: template.notes,
  };
}

function achievementFields(achievement: Achievement): Record<string, unknown> {
  return {
    title: achievement.title,
    conciseVersion: achievement.conciseVersion,
    detailedVersion: achievement.detailedVersion,
  };
}

function actionFields(action: LeadAction): Record<string, unknown> {
  return {
    title: action.title,
    details: action.details,
  };
}

function talkingPointFields(
  talkingPoint: LeadTalkingPoint,
): Record<string, unknown> {
  return { text: talkingPoint.text };
}

function actionLeadFields(
  actionLead: LeadActionLead,
  sourceTouchpointTargetKey: string,
): Record<string, unknown> {
  return {
    status: actionLead.status,
    dueDate: actionLead.dueDate,
    sourceTouchpointTargetKey,
  };
}

export function createJobSearchImportPlan(
  payload: JobSearchBackupPayload,
  snapshot: ImportSnapshot,
): JobSearchImportPlan {
  const companyTargets = new Map<number, EntityTarget>();
  const companyItems: ImportPreviewItem<Company>[] = [];
  const companiesByName = new Map<string, ImportPreviewItem<Company>>();

  payload.companies.forEach((incoming, index) => {
    const nameKey = normalizeText(incoming.companyName);
    const localMatches = snapshot.companies.filter(
      (company) => normalizeText(company.companyName) === nameKey,
    );
    const localMatch = uniqueLocalMatch(
      localMatches,
      "company",
      incoming.companyName,
    );
    const priorImport = companiesByName.get(nameKey);
    const existing = localMatch ?? priorImport?.incoming;
    const existingId = localMatch?.id;
    const targetKey = existingId !== undefined
      ? `company:${existingId}`
      : priorImport?.targetKey ?? `company:new:${index}`;
    const item = makeItem(
      "companies",
      index,
      incoming,
      incoming.id,
      incoming.companyName,
      existing,
      existingId,
      existing
        ? differences(
            companyFields(existing),
            companyFields(incoming),
            ["companyName", "sector", "website", "linkedin", "notes"],
          )
        : [],
      undefined,
      targetKey,
    );
    companyItems.push(item);
    if (nameKey && !companiesByName.has(nameKey)) {
      companiesByName.set(nameKey, item);
    }
    if (incoming.id !== undefined) {
      companyTargets.set(
        incoming.id,
        existingId !== undefined
          ? { key: `company:${existingId}`, localId: existingId }
          : { key: targetKey },
      );
    }
  });

  const leadTargets = new Map<number, EntityTarget>();
  const leadItems: ImportPreviewItem<Lead>[] = [];
  const leadsByIdentity = new Map<string, ImportPreviewItem<Lead>>();

  payload.leads.forEach((incoming, index) => {
    const companyTarget = companyTargets.get(incoming.companyId);
    const companyId = companyTarget?.localId;
    const companyName =
      payload.companies.find((company) => company.id === incoming.companyId)
        ?.companyName ??
      snapshot.companies.find((company) => company.id === companyId)?.companyName ??
      "Unknown company";
    const identity = `${companyTarget?.key ?? `missing-company:${incoming.companyId}`}:${normalizeText(incoming.name)}`;
    const localMatches = companyId === undefined
      ? []
      : snapshot.leads.filter(
          (lead) =>
            lead.companyId === companyId &&
            normalizeText(lead.name) === normalizeText(incoming.name),
        );
    const localMatch = uniqueLocalMatch(localMatches, "lead", incoming.name);
    const priorImport = leadsByIdentity.get(identity);
    const existing = localMatch ?? priorImport?.incoming;
    const existingId = localMatch?.id;
    const targetKey = existingId !== undefined
      ? `lead:${existingId}`
      : priorImport?.targetKey ?? `lead:new:${index}`;
    const item = makeItem(
      "leads",
      index,
      incoming,
      incoming.id,
      incoming.name,
      existing,
      existingId,
      existing
        ? differences(
            leadFields(existing),
            leadFields(incoming),
            Object.keys(leadFields(incoming)),
          )
        : [],
      companyName,
      targetKey,
    );
    leadItems.push(item);
    if (!leadsByIdentity.has(identity)) leadsByIdentity.set(identity, item);
    if (incoming.id !== undefined) {
      leadTargets.set(
        incoming.id,
        existingId !== undefined
          ? { key: `lead:${existingId}`, localId: existingId }
          : { key: targetKey },
      );
    }
  });

  const talkingPointItems: ImportPreviewItem<LeadTalkingPoint>[] = [];
  const talkingPointsByIdentity = new Map<
    string,
    ImportPreviewItem<LeadTalkingPoint>
  >();
  payload.leadTalkingPoints.forEach((incoming, index) => {
    const leadTarget = leadTargets.get(incoming.leadId);
    const leadId = leadTarget?.localId;
    const importedLead = payload.leads.find(
      (candidate) => candidate.id === incoming.leadId,
    );
    const leadName =
      importedLead?.name ??
      snapshot.leads.find((candidate) => candidate.id === leadId)?.name ??
      "Unknown lead";
    const companyName =
      (importedLead &&
        payload.companies.find(
          (candidate) => candidate.id === importedLead.companyId,
        )?.companyName) ??
      snapshot.companies.find(
        (candidate) =>
          candidate.id ===
          snapshot.leads.find((lead) => lead.id === leadId)?.companyId,
      )?.companyName ??
      "Unknown company";
    const identity = `${leadTarget?.key ?? `missing-lead:${incoming.leadId}`}:${incoming.createdAt}`;
    const localMatches =
      leadId === undefined
        ? []
        : snapshot.talkingPoints.filter(
            (point) =>
              point.leadId === leadId &&
              point.createdAt === incoming.createdAt,
          );
    const localMatch = uniqueLocalMatch(
      localMatches,
      "talking point",
      `${leadName}: ${incoming.text}`,
    );
    const priorImport = talkingPointsByIdentity.get(identity);
    const existing = localMatch ?? priorImport?.incoming;
    const existingId = localMatch?.id;
    const targetKey =
      existingId !== undefined
        ? `talking-point:${existingId}`
        : priorImport?.targetKey ?? `talking-point:new:${index}`;
    const item = makeItem(
      "talkingPoints",
      index,
      incoming,
      incoming.id,
      incoming.text,
      existing,
      existingId,
      existing
        ? differences(
            talkingPointFields(existing),
            talkingPointFields(incoming),
            ["text"],
          )
        : [],
      `${leadName} · ${companyName}`,
      targetKey,
    );
    talkingPointItems.push(item);
    if (!talkingPointsByIdentity.has(identity)) {
      talkingPointsByIdentity.set(identity, item);
    }
  });

  const applicationItems: ImportPreviewItem<Application>[] = [];
  const applicationsByIdentity = new Map<string, ImportPreviewItem<Application>>();
  payload.applications.forEach((incoming, index) => {
    const companyTarget = companyTargets.get(incoming.companyId);
    const companyId = companyTarget?.localId;
    const companyName =
      payload.companies.find((company) => company.id === incoming.companyId)
        ?.companyName ??
      snapshot.companies.find((company) => company.id === companyId)?.companyName ??
      "Unknown company";
    const jobIdentity = normalizeText(incoming.jobLink)
      ? normalizeText(incoming.jobLink)
      : `${normalizeText(incoming.portal)}:${normalizeText(incoming.appliedDate)}`;
    const identity = `${companyTarget?.key ?? `missing-company:${incoming.companyId}`}:${normalizeText(incoming.role)}:${jobIdentity}`;
    const localMatches = companyId === undefined
      ? []
      : snapshot.applications.filter((application) =>
          application.companyId === companyId &&
          normalizeText(application.role) === normalizeText(incoming.role) &&
          (normalizeText(incoming.jobLink)
            ? normalizeText(application.jobLink) === normalizeText(incoming.jobLink)
            : normalizeText(application.portal) === normalizeText(incoming.portal) &&
              normalizeText(application.appliedDate) === normalizeText(incoming.appliedDate)),
        );
    const localMatch = uniqueLocalMatch(
      localMatches,
      "application",
      `${incoming.role} at ${companyName}`,
    );
    const priorImport = applicationsByIdentity.get(identity);
    const existing = localMatch ?? priorImport?.incoming;
    const existingId = localMatch?.id;
    const item = makeItem(
      "applications",
      index,
      incoming,
      incoming.id,
      `${incoming.role} at ${companyName}`,
      existing,
      existingId,
      existing
        ? differences(
            applicationFields(existing),
            applicationFields(incoming),
            Object.keys(applicationFields(incoming)),
          )
        : [],
      companyName,
      existingId !== undefined
        ? `application:${existingId}`
        : priorImport?.targetKey ?? `application:new:${index}`,
    );
    applicationItems.push(item);
    if (!applicationsByIdentity.has(identity)) {
      applicationsByIdentity.set(identity, item);
    }
  });

  const templateTargets = new Map<number, EntityTarget>();
  const templateItems: ImportPreviewItem<Template>[] = [];
  const templatesByIdentity = new Map<string, ImportPreviewItem<Template>>();
  payload.templates.forEach((incoming, index) => {
    const identity = `${normalizeText(incoming.type)}:${normalizeText(incoming.title)}`;
    const localMatches = snapshot.templates.filter(
      (template) =>
        normalizeText(template.type) === normalizeText(incoming.type) &&
        normalizeText(template.title) === normalizeText(incoming.title),
    );
    const localMatch = uniqueLocalMatch(
      localMatches,
      "template",
      incoming.title,
    );
    const priorImport = templatesByIdentity.get(identity);
    const existing = localMatch ?? priorImport?.incoming;
    const existingId = localMatch?.id;
    const item = makeItem(
      "templates",
      index,
      incoming,
      incoming.id,
      incoming.title,
      existing,
      existingId,
      existing
        ? differences(
            templateFields(existing),
            templateFields(incoming),
            Object.keys(templateFields(incoming)),
          )
        : [],
      incoming.type,
      existingId !== undefined
        ? `template:${existingId}`
        : priorImport?.targetKey ?? `template:new:${index}`,
    );
    templateItems.push(item);
    if (!templatesByIdentity.has(identity)) templatesByIdentity.set(identity, item);
    if (incoming.id !== undefined) {
      templateTargets.set(
        incoming.id,
        existingId !== undefined
          ? { key: `template:${existingId}`, localId: existingId }
          : { key: item.targetKey ?? item.key },
      );
    }
  });

  const touchpointTargets = new Map<number, EntityTarget>();
  const touchpointItems: ImportPreviewItem<LeadTouchpoint>[] = [];
  const touchpointsByIdentity = new Map<string, ImportPreviewItem<LeadTouchpoint>>();
  payload.leadTouchpoints.forEach((incoming, index) => {
    const leadTarget = leadTargets.get(incoming.leadId);
    const leadId = leadTarget?.localId;
    const leadName =
      payload.leads.find((lead) => lead.id === incoming.leadId)?.name ??
      snapshot.leads.find((lead) => lead.id === leadId)?.name ??
      "Unknown lead";
    const templateTarget = incoming.templateId == null
      ? { key: "template:none" }
      : templateTargets.get(incoming.templateId) ?? {
          key: `template:missing:${incoming.templateId}`,
        };
    const identity = `${leadTarget?.key ?? `missing-lead:${incoming.leadId}`}:${normalizeText(incoming.channel)}:${normalizeText(incoming.type)}:${incoming.occurredAt}`;
    const localMatches = leadId === undefined
      ? []
      : snapshot.touchpoints.filter(
          (touchpoint) =>
            touchpoint.leadId === leadId &&
            touchpoint.channel === incoming.channel &&
            normalizeText(touchpoint.type) === normalizeText(incoming.type) &&
            touchpoint.occurredAt === incoming.occurredAt,
        );
    const localMatch = uniqueLocalMatch(
      localMatches,
      "touchpoint",
      `${incoming.channel} ${incoming.type} for ${leadName}`,
    );
    const priorImport = touchpointsByIdentity.get(identity);
    const existing = localMatch ?? priorImport?.incoming;
    const existingId = localMatch?.id;
    const localTemplateTarget = existing?.templateId == null
      ? { key: "template:none" }
      : { key: `template:${existing.templateId}` };
    const incomingFields = touchpointFields(incoming, templateTarget.key);
    const existingFields = existing
      ? touchpointFields(existing, localTemplateTarget.key)
      : {};
    const item = makeItem(
      "touchpoints",
      index,
      incoming,
      incoming.id,
      `${incoming.channel} ${incoming.type} for ${leadName}`,
      existing,
      existingId,
      existing
        ? differences(
            existingFields,
            incomingFields,
            Object.keys(incomingFields),
          )
        : [],
      leadName,
      existingId !== undefined
        ? `touchpoint:${existingId}`
        : priorImport?.targetKey ?? `touchpoint:new:${index}`,
    );
    touchpointItems.push(item);
    if (incoming.id !== undefined) {
      touchpointTargets.set(
        incoming.id,
        existingId !== undefined
          ? { key: `touchpoint:${existingId}`, localId: existingId }
          : { key: item.targetKey ?? item.key },
      );
    }
    if (!touchpointsByIdentity.has(identity)) {
      touchpointsByIdentity.set(identity, item);
    }
  });

  const achievementItems: ImportPreviewItem<Achievement>[] = [];
  const achievementsByTitle = new Map<string, ImportPreviewItem<Achievement>>();
  payload.achievements.forEach((incoming, index) => {
    const identity = normalizeText(incoming.title);
    const localMatches = snapshot.achievements.filter(
      (achievement) => normalizeText(achievement.title) === identity,
    );
    const localMatch = uniqueLocalMatch(
      localMatches,
      "achievement",
      incoming.title,
    );
    const priorImport = achievementsByTitle.get(identity);
    const existing = localMatch ?? priorImport?.incoming;
    const existingId = localMatch?.id;
    const item = makeItem(
      "achievements",
      index,
      incoming,
      incoming.id,
      incoming.title,
      existing,
      existingId,
      existing
        ? differences(
            achievementFields(existing),
            achievementFields(incoming),
            Object.keys(achievementFields(incoming)),
          )
        : [],
      undefined,
      existingId !== undefined
        ? `achievement:${existingId}`
        : priorImport?.targetKey ?? `achievement:new:${index}`,
    );
    achievementItems.push(item);
    if (!achievementsByTitle.has(identity)) {
      achievementsByTitle.set(identity, item);
    }
  });

  const actionTargets = new Map<number, EntityTarget>();
  const actionItems: ImportPreviewItem<LeadAction>[] = [];
  const actionsByIdentity = new Map<string, ImportPreviewItem<LeadAction>>();
  payload.leadActions.forEach((incoming, index) => {
    const identity = `${normalizeText(incoming.title)}:${incoming.createdAt}`;
    const localMatches = snapshot.leadActions.filter(
      (action) =>
        normalizeText(action.title) === normalizeText(incoming.title) &&
        action.createdAt === incoming.createdAt,
    );
    const localMatch = uniqueLocalMatch(
      localMatches,
      "action",
      incoming.title,
    );
    const priorImport = actionsByIdentity.get(identity);
    const existing = localMatch ?? priorImport?.incoming;
    const existingId = localMatch?.id;
    const targetKey =
      existingId !== undefined
        ? `action:${existingId}`
        : priorImport?.targetKey ?? `action:new:${index}`;
    const item = makeItem(
      "actions",
      index,
      incoming,
      incoming.id,
      incoming.title,
      existing,
      existingId,
      existing
        ? differences(
            actionFields(existing),
            actionFields(incoming),
            ["title", "details"],
          )
        : [],
      undefined,
      targetKey,
    );
    actionItems.push(item);
    if (!actionsByIdentity.has(identity)) {
      actionsByIdentity.set(identity, item);
    }
    if (incoming.id !== undefined) {
      actionTargets.set(
        incoming.id,
        existingId !== undefined
          ? { key: `action:${existingId}`, localId: existingId }
          : { key: targetKey },
      );
    }
  });

  const actionLinkItems: ImportPreviewItem<LeadActionLead>[] = [];
  const actionLinksByIdentity = new Map<
    string,
    ImportPreviewItem<LeadActionLead>
  >();
  payload.leadActionLeads.forEach((incoming, index) => {
    const actionTarget = actionTargets.get(incoming.actionId);
    const leadTarget = leadTargets.get(incoming.leadId);
    const action = payload.leadActions.find(
      (candidate) => candidate.id === incoming.actionId,
    );
    const incomingLead = payload.leads.find(
      (candidate) => candidate.id === incoming.leadId,
    );
    const localLead = snapshot.leads.find(
      (candidate) => candidate.id === leadTarget?.localId,
    );
    const leadName = incomingLead?.name ?? localLead?.name ?? "Unknown lead";
    const companyName =
      (incomingLead &&
        payload.companies.find(
          (company) => company.id === incomingLead.companyId,
        )?.companyName) ??
      snapshot.companies.find(
        (company) => company.id === localLead?.companyId,
      )?.companyName ??
      "Unknown company";
    const sourceTouchpointTarget =
      incoming.sourceTouchpointId === null
        ? { key: "touchpoint:none" }
        : touchpointTargets.get(incoming.sourceTouchpointId) ?? {
            key: `touchpoint:missing:${incoming.sourceTouchpointId}`,
          };
    const identity = `${leadTarget?.key ?? `missing-lead:${incoming.leadId}`}:${normalizeText(action?.title)}:${action?.createdAt ?? "missing-date"}`;
    const localMatches =
      actionTarget?.localId === undefined || leadTarget?.localId === undefined
        ? []
        : snapshot.leadActionLeads.filter(
            (link) =>
              link.actionId === actionTarget.localId &&
              link.leadId === leadTarget.localId,
          );
    const localMatch = uniqueLocalMatch(
      localMatches,
      "action link",
      `${action?.title ?? "Unknown task"} for ${leadName}`,
    );
    const priorImport = actionLinksByIdentity.get(identity);
    const existing = localMatch ?? priorImport?.incoming;
    const existingId = localMatch?.id;
    const existingSourceTouchpointTargetKey = existing
      ? localMatch
        ? existing.sourceTouchpointId === null
          ? "touchpoint:none"
          : `touchpoint:${existing.sourceTouchpointId}`
        : existing.sourceTouchpointId === null
          ? "touchpoint:none"
          : touchpointTargets.get(existing.sourceTouchpointId)?.key ??
            `touchpoint:missing:${existing.sourceTouchpointId}`
      : "touchpoint:none";
    const item = makeItem(
      "actionLinks",
      index,
      incoming,
      incoming.id,
      `${action?.title ?? "Unknown task"} — ${leadName}`,
      existing,
      existingId,
      existing
        ? differences(
            actionLeadFields(
              existing,
              existingSourceTouchpointTargetKey,
            ),
            actionLeadFields(
              incoming,
              sourceTouchpointTarget.key,
            ),
            ["status", "dueDate", "sourceTouchpointTargetKey"],
          )
        : [],
      `${leadName} · ${companyName}`,
      existingId !== undefined
        ? `action-link:${existingId}`
        : priorImport?.targetKey ?? `action-link:new:${index}`,
    );
    actionLinkItems.push(item);
    if (!actionLinksByIdentity.has(identity)) {
      actionLinksByIdentity.set(identity, item);
    }
  });

  return {
    payload,
    snapshotFingerprint: fingerprintImportSnapshot(snapshot),
    companies: companyItems,
    leads: leadItems,
    applications: applicationItems,
    touchpoints: touchpointItems,
    templates: templateItems,
    achievements: achievementItems,
    actions: actionItems,
    actionLinks: actionLinkItems,
    talkingPoints: talkingPointItems,
  };
}

export function getImportPlanItems(plan: JobSearchImportPlan) {
  return [
    ...plan.companies,
    ...plan.leads,
    ...plan.applications,
    ...plan.touchpoints,
    ...plan.templates,
    ...plan.achievements,
    ...plan.actions,
    ...plan.actionLinks,
    ...plan.talkingPoints,
  ];
}
