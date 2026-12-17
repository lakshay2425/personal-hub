import { getDB } from "../db";
import {
  matchesLeadActionQuery,
  resolveLeadActionCompletedAt,
} from "../lib/leadActionUtils";
import type {
  LeadAction,
  LeadActionLead,
  LeadActionStatus,
  LeadActionWithLead,
  LeadTouchpoint,
} from "../types";

export interface LeadActionLinkInput {
  leadId: number;
  dueDate?: string;
  sourceTouchpointId?: number | null;
}

export interface CreateLeadActionInput {
  title: string;
  details: string;
  leadLinks: LeadActionLinkInput[];
}

function normalizeDueDate(value: string | undefined): string {
  if (!value) return "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Due date must be a valid calendar date");
  }
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    throw new Error("Due date must be a valid calendar date");
  }
  return value;
}

function normalizeTitle(value: string): string {
  const title = value.trim();
  if (!title) throw new Error("Action title is required");
  return title;
}

function validateStatus(value: LeadActionStatus): LeadActionStatus {
  if (!["open", "inProgress", "done", "cancelled"].includes(value)) {
    throw new Error("Invalid action status");
  }
  return value;
}

async function validateLeadLinks(leadLinks: LeadActionLinkInput[]) {
  if (leadLinks.length === 0) {
    throw new Error("Select at least one lead");
  }
  const uniqueLeadIds = [...new Set(leadLinks.map(({ leadId }) => leadId))];
  if (uniqueLeadIds.length !== leadLinks.length) {
    throw new Error("A task can only be linked to a lead once");
  }

  const database = getDB();
  for (const link of leadLinks) {
    const lead = await database.leads.get(link.leadId);
    if (!lead) throw new Error("Lead not found");
    if (link.sourceTouchpointId != null) {
      const touchpoint = await database.leadTouchpoints.get(
        link.sourceTouchpointId,
      );
      if (!touchpoint || touchpoint.leadId !== link.leadId) {
        throw new Error("Source touchpoint must belong to the selected lead");
      }
    }
    normalizeDueDate(link.dueDate);
  }
}

async function hydrateLinks(
  links: LeadActionLead[],
): Promise<LeadActionWithLead[]> {
  if (links.length === 0) return [];
  const database = getDB();
  const actionIds = [...new Set(links.map((link) => link.actionId))];
  const leadIds = [...new Set(links.map((link) => link.leadId))];
  const touchpointIds = [
    ...new Set(
      links
        .map((link) => link.sourceTouchpointId)
        .filter((id): id is number => id !== null),
    ),
  ];
  const [actions, leads, touchpoints] = await Promise.all([
    database.leadActions.bulkGet(actionIds),
    database.leads.bulkGet(leadIds),
    touchpointIds.length
      ? database.leadTouchpoints.bulkGet(touchpointIds)
      : Promise.resolve([]),
  ]);
  const companyIds = [
    ...new Set(
      leads
        .filter((lead) => lead !== undefined)
        .map((lead) => lead.companyId),
    ),
  ];
  const companies = await database.companies.bulkGet(companyIds);
  const actionById = new Map(
    actions
      .filter((action): action is LeadAction & { id: number } =>
        Boolean(action?.id),
      )
      .map((action) => [action.id, action]),
  );
  const leadById = new Map(
    leads
      .filter((lead): lead is NonNullable<typeof lead> & { id: number } =>
        Boolean(lead?.id),
      )
      .map((lead) => [lead.id, lead]),
  );
  const companyById = new Map(
    companies
      .filter((company): company is NonNullable<typeof company> & { id: number } =>
        Boolean(company?.id),
      )
      .map((company) => [company.id, company]),
  );
  const touchpointById = new Map<number, LeadTouchpoint>();
  for (const touchpoint of touchpoints) {
    if (touchpoint?.id !== undefined) {
      touchpointById.set(touchpoint.id, touchpoint);
    }
  }

  return links.map((link) => {
    const action = actionById.get(link.actionId);
    const lead = leadById.get(link.leadId);
    const company = lead ? companyById.get(lead.companyId) : undefined;
    if (!action || !lead || !company || link.id === undefined) {
      throw new Error("Action relationship data is incomplete");
    }
    const sourceTouchpoint =
      link.sourceTouchpointId === null
        ? undefined
        : touchpointById.get(link.sourceTouchpointId);
    if (link.sourceTouchpointId !== null && !sourceTouchpoint) {
      throw new Error("Action source touchpoint was not found");
    }
    return {
      ...link,
      id: link.id,
      action,
      lead: { ...lead, id: lead.id! },
      companyName: company.companyName,
      sourceTouchpoint,
    };
  });
}

export async function getAllLeadActions(): Promise<LeadActionWithLead[]> {
  const database = getDB();
  const links = await database.leadActionLeads.toArray();
  return hydrateLinks(links);
}

export async function getLeadActionsByLeadId(
  leadId: number,
): Promise<LeadActionWithLead[]> {
  const database = getDB();
  const links = await database.leadActionLeads
    .where("leadId")
    .equals(leadId)
    .toArray();
  return hydrateLinks(links);
}

export async function searchLeadActions(
  query: string,
): Promise<LeadActionWithLead[]> {
  const actions = await getAllLeadActions();
  return actions.filter((action) => matchesLeadActionQuery(action, query));
}

export async function createLeadAction(
  input: CreateLeadActionInput,
): Promise<number> {
  const title = normalizeTitle(input.title);
  const details = input.details.trim();
  const leadLinks = input.leadLinks.map((link) => ({
    ...link,
    dueDate: normalizeDueDate(link.dueDate),
  }));
  const database = getDB();

  return database.transaction(
    "rw",
    [
      database.leadActions,
      database.leadActionLeads,
      database.leads,
      database.leadTouchpoints,
    ],
    async () => {
      await validateLeadLinks(leadLinks);
      const now = Date.now();
      const actionId = await database.leadActions.add({
        title,
        details,
        createdAt: now,
        updatedAt: now,
      });
      for (const link of leadLinks) {
        await database.leadActionLeads.add({
          actionId: actionId as number,
          leadId: link.leadId,
          sourceTouchpointId: link.sourceTouchpointId ?? null,
          status: "open",
          dueDate: link.dueDate ?? "",
          createdAt: now,
          updatedAt: now,
          completedAt: null,
        });
      }
      return actionId as number;
    },
  );
}

export async function updateLeadAction(
  actionId: number,
  data: Partial<Pick<LeadAction, "title" | "details">>,
  leadIds?: number[],
): Promise<void> {
  const database = getDB();
  const uniqueLeadIds = leadIds === undefined ? undefined : [...new Set(leadIds)];
  if (uniqueLeadIds && uniqueLeadIds.length === 0) {
    throw new Error("A task must stay linked to at least one lead");
  }
  if (uniqueLeadIds && uniqueLeadIds.length !== leadIds?.length) {
    throw new Error("A task can only be linked to a lead once");
  }

  await database.transaction(
    "rw",
    [
      database.leadActions,
      database.leadActionLeads,
      database.leads,
    ],
    async () => {
      const existing = await database.leadActions.get(actionId);
      if (!existing) throw new Error("Action not found");
      const changes: Partial<LeadAction> = { updatedAt: Date.now() };
      if (data.title !== undefined) changes.title = normalizeTitle(data.title);
      if (data.details !== undefined) changes.details = data.details.trim();
      await database.leadActions.update(actionId, changes);
      if (uniqueLeadIds === undefined) return;

      for (const leadId of uniqueLeadIds) {
        if (!(await database.leads.get(leadId))) {
          throw new Error("Lead not found");
        }
      }

      const currentLinks = await database.leadActionLeads
        .where("actionId")
        .equals(actionId)
        .toArray();
      const selectedIds = new Set(uniqueLeadIds);
      const linksToRemove = currentLinks.filter(
        (link) => !selectedIds.has(link.leadId),
      );
      if (linksToRemove.length > 0) {
        await database.leadActionLeads.bulkDelete(
          linksToRemove.map((link) => link.id!),
        );
      }

      const existingLeadIds = new Set(currentLinks.map((link) => link.leadId));
      const now = Date.now();
      for (const leadId of uniqueLeadIds) {
        if (existingLeadIds.has(leadId)) continue;
        await database.leadActionLeads.add({
          actionId,
          leadId,
          sourceTouchpointId: null,
          status: "open",
          dueDate: "",
          createdAt: now,
          updatedAt: now,
          completedAt: null,
        });
      }
    },
  );
}

export async function updateLeadActionLead(
  linkId: number,
  data: Partial<
    Pick<LeadActionLead, "status" | "dueDate" | "sourceTouchpointId">
  >,
): Promise<void> {
  const database = getDB();
  await database.transaction(
    "rw",
    [database.leadActionLeads, database.leadTouchpoints],
    async () => {
      const existing = await database.leadActionLeads.get(linkId);
      if (!existing) throw new Error("Action lead link not found");
      const status =
        data.status === undefined
          ? existing.status
          : validateStatus(data.status);
      const sourceTouchpointId =
        data.sourceTouchpointId === undefined
          ? existing.sourceTouchpointId
          : data.sourceTouchpointId;
      if (sourceTouchpointId !== null) {
        const touchpoint =
          await database.leadTouchpoints.get(sourceTouchpointId);
        if (!touchpoint || touchpoint.leadId !== existing.leadId) {
          throw new Error(
            "Source touchpoint must belong to the linked lead",
          );
        }
      }
      const completedAt = resolveLeadActionCompletedAt(
        existing.status,
        existing.completedAt,
        status,
        Date.now(),
      );
      await database.leadActionLeads.update(linkId, {
        ...(data.status === undefined ? {} : { status }),
        ...(data.dueDate === undefined
          ? {}
          : { dueDate: normalizeDueDate(data.dueDate) }),
        ...(data.sourceTouchpointId === undefined
          ? {}
          : { sourceTouchpointId }),
        completedAt,
        updatedAt: Date.now(),
      });
    },
  );
}

export async function deleteLeadActionLead(linkId: number): Promise<void> {
  const database = getDB();
  await database.transaction(
    "rw",
    [database.leadActions, database.leadActionLeads],
    async () => {
      const link = await database.leadActionLeads.get(linkId);
      if (!link) return;
      await database.leadActionLeads.delete(linkId);
      const remaining = await database.leadActionLeads
        .where("actionId")
        .equals(link.actionId)
        .count();
      if (remaining === 0) {
        await database.leadActions.delete(link.actionId);
      }
    },
  );
}

export async function deleteLeadAction(actionId: number): Promise<void> {
  const database = getDB();
  await database.transaction(
    "rw",
    [database.leadActions, database.leadActionLeads],
    async () => {
      await database.leadActionLeads
        .where("actionId")
        .equals(actionId)
        .delete();
      await database.leadActions.delete(actionId);
    },
  );
}
