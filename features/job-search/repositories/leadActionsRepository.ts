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

export interface CreateLeadActionInput {
  title: string;
  details: string;
}

export interface LinkLeadActionInput {
  actionId: number;
  leadId: number;
  dueDate?: string;
  sourceTouchpointId?: number | null;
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

async function validateLeadActionLink(input: LinkLeadActionInput) {
  const database = getDB();
  if (!(await database.leadActions.get(input.actionId))) {
    throw new Error("Action not found");
  }
  if (!(await database.leads.get(input.leadId))) {
    throw new Error("Lead not found");
  }
  const existingLink = await database.leadActionLeads
    .where("[actionId+leadId]")
    .equals([input.actionId, input.leadId])
    .first();
  if (existingLink) {
    throw new Error("This task is already linked to the selected lead");
  }
  if (input.sourceTouchpointId != null) {
    const touchpoint = await database.leadTouchpoints.get(
      input.sourceTouchpointId,
    );
    if (!touchpoint || touchpoint.leadId !== input.leadId) {
      throw new Error("Source touchpoint must belong to the selected lead");
    }
  }
  return normalizeDueDate(input.dueDate);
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

export async function getAllLeadActionTasks(): Promise<
  Array<LeadAction & { id: number }>
> {
  const database = getDB();
  const tasks = await database.leadActions.toArray();
  return tasks
    .map((task) => {
      if (task.id === undefined) {
        throw new Error("Action is missing its local ID");
      }
      return { ...task, id: task.id };
    })
    .sort((a, b) => b.createdAt - a.createdAt || b.id - a.id);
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
  const database = getDB();

  return database.transaction(
    "rw",
    database.leadActions,
    async () => {
      const now = Date.now();
      const actionId = await database.leadActions.add({
        title,
        details,
        createdAt: now,
        updatedAt: now,
      });
      if (typeof actionId !== "number") {
        throw new Error("Could not save action");
      }
      return actionId;
    },
  );
}

export async function linkLeadActionToLead(
  input: LinkLeadActionInput,
): Promise<number> {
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
      const validatedDueDate = await validateLeadActionLink(input);
      const now = Date.now();
      const linkId = await database.leadActionLeads.add({
        actionId: input.actionId,
        leadId: input.leadId,
        sourceTouchpointId: input.sourceTouchpointId ?? null,
        status: "open",
        dueDate: validatedDueDate,
        createdAt: now,
        updatedAt: now,
        completedAt: null,
      });
      if (typeof linkId !== "number") {
        throw new Error("Could not link action to lead");
      }
      return linkId;
    },
  );
}

export async function updateLeadAction(
  actionId: number,
  data: Partial<Pick<LeadAction, "title" | "details">>,
): Promise<void> {
  const database = getDB();
  await database.transaction(
    "rw",
    database.leadActions,
    async () => {
      const existing = await database.leadActions.get(actionId);
      if (!existing) throw new Error("Action not found");
      const changes: Partial<LeadAction> = { updatedAt: Date.now() };
      if (data.title !== undefined) changes.title = normalizeTitle(data.title);
      if (data.details !== undefined) changes.details = data.details.trim();
      await database.leadActions.update(actionId, changes);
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
    database.leadActionLeads,
    async () => {
      const link = await database.leadActionLeads.get(linkId);
      if (!link) return;
      await database.leadActionLeads.delete(linkId);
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
