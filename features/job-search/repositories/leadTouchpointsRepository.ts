import {
  DEFAULT_RESPONSE_STATUS,
  DEFAULT_TOUCHPOINT_STATUS,
  isLeadChannel,
  LEGACY_LEAD_CHANNEL,
} from "../constants";
import { getDB } from "../db";
import { logActivity } from "../lib/activityLog";
import { isTimestampInWeek } from "../lib/dateUtils";
import {
  getFirstFollowUpDate,
  isCompletedFollowUpTouchpoint,
  isInitialSentMessage,
  isReplied,
  resolveFollowUpDelayDays,
} from "../lib/followUpScheduling";
import {
  ensureListOption,
  getListSettings,
} from "./listSettingsRepository";
import type {
  Lead,
  LeadChannel,
  LeadTouchpoint,
  LeadWithTouchpoints,
} from "../types";

export type LeadTouchpointInput = Omit<
  LeadTouchpoint,
  "id" | "leadId" | "createdAt"
>;

function normalizeChannel(channel: LeadChannel): LeadChannel {
  return isLeadChannel(channel) ? channel : LEGACY_LEAD_CHANNEL;
}

function groupLeadsWithTouchpoints(
  leads: Lead[],
  touchpoints: LeadTouchpoint[],
): LeadWithTouchpoints[] {
  const byLeadId = new Map<number, LeadTouchpoint[]>();

  for (const touchpoint of touchpoints) {
    const list = byLeadId.get(touchpoint.leadId) ?? [];
    list.push(touchpoint);
    byLeadId.set(touchpoint.leadId, list);
  }

  const grouped: LeadWithTouchpoints[] = leads
    .filter((lead): lead is Lead & { id: number } => Boolean(lead.id))
    .map((lead) => ({
      ...lead,
      id: lead.id,
      isAlumni: lead.isAlumni === true,
      touchpoints: (byLeadId.get(lead.id) ?? []).sort(
        (a, b) => b.occurredAt - a.occurredAt,
      ),
    }));

  grouped.sort((a, b) => {
    const aLatest = a.touchpoints[0]?.occurredAt ?? a.createdAt;
    const bLatest = b.touchpoints[0]?.occurredAt ?? b.createdAt;
    return bLatest - aLatest;
  });

  return grouped;
}

async function evaluateLeadStatus(leadId: number): Promise<void> {
  const database = getDB();
  const [settings, touchpoints] = await Promise.all([
    getListSettings(),
    database.leadTouchpoints.where("leadId").equals(leadId).toArray(),
  ]);

  const hasContactedTrigger = touchpoints.some((touchpoint) =>
    settings.contactedTriggerStatuses.includes(touchpoint.status),
  );

  await database.leads.update(leadId, {
    status: hasContactedTrigger
      ? settings.contactedLeadStatus
      : settings.newLeadStatus,
  });
}

export async function getAllLeadsWithTouchpoints(): Promise<
  LeadWithTouchpoints[]
> {
  const database = getDB();
  const [leads, touchpoints] = await Promise.all([
    database.leads.toArray(),
    database.leadTouchpoints.toArray(),
  ]);

  return groupLeadsWithTouchpoints(leads, touchpoints);
}

export async function getTouchpointsByLeadId(
  leadId: number,
): Promise<LeadTouchpoint[]> {
  const database = getDB();
  const touchpoints = await database.leadTouchpoints
    .where("leadId")
    .equals(leadId)
    .toArray();

  return touchpoints.sort((a, b) => b.occurredAt - a.occurredAt);
}

export async function addTouchpoint(
  leadId: number,
  input: LeadTouchpointInput,
  options: { updateLeadStatus?: boolean } = {},
): Promise<number> {
  const database = getDB();
  const lead = await database.leads.get(leadId);
  if (!lead) {
    throw new Error("Lead not found");
  }

  const channel = normalizeChannel(input.channel);
  const type = input.type.trim() || "Other";
  const status = input.status.trim() || DEFAULT_TOUCHPOINT_STATUS;
  const responseStatus =
    input.responseStatus?.trim() || DEFAULT_RESPONSE_STATUS;
  const now = Date.now();

  await Promise.all([
    ensureListOption("touchpointTypes", type),
    ensureListOption("touchpointStatuses", status),
    ensureListOption("responseStatuses", responseStatus),
  ]);

  const id = await database.leadTouchpoints.add({
    leadId,
    channel,
    type,
    purpose: input.purpose?.trim() ?? "",
    status,
    responseStatus,
    templateId: input.templateId ?? null,
    context: input.context.trim(),
    occurredAt: input.occurredAt || now,
    createdAt: now,
  });

  const savedTouchpoint: LeadTouchpoint = {
    ...input,
    id: id as number,
    leadId,
    channel,
    type,
    status,
    responseStatus,
    templateId: input.templateId ?? null,
    context: input.context.trim(),
    createdAt: now,
  };
  if (isInitialSentMessage(savedTouchpoint) && !isReplied(savedTouchpoint)) {
    const settings = await getListSettings();
    const delay = resolveFollowUpDelayDays(lead, settings.followUpDelayDays);
    await database.leads.update(leadId, {
      nextFollowUpDate: "",
      scheduledFirstFollowUpDate: getFirstFollowUpDate(savedTouchpoint.occurredAt, delay),
      scheduledFirstFollowUpTouchpointId: id as number,
    });
  } else if (isCompletedFollowUpTouchpoint(savedTouchpoint)) {
    await database.leads.update(leadId, {
      scheduledFirstFollowUpDate: "",
      scheduledFirstFollowUpTouchpointId: undefined,
    });
  }

  if (options.updateLeadStatus !== false) {
    await evaluateLeadStatus(leadId);
  }
  await logActivity("lead", leadId, "Touchpoint Added");
  return id as number;
}

export async function updateTouchpoint(
  id: number,
  partial: Partial<LeadTouchpointInput>,
  options: { updateLeadStatus?: boolean } = {},
): Promise<void> {
  const database = getDB();
  const existing = await database.leadTouchpoints.get(id);
  if (!existing) {
    throw new Error("Touchpoint not found");
  }

  const type =
    partial.type !== undefined ? partial.type.trim() || "Other" : existing.type;
  const status =
    partial.status !== undefined
      ? partial.status.trim() || DEFAULT_TOUCHPOINT_STATUS
      : existing.status;
  const responseStatus =
    partial.responseStatus !== undefined
      ? partial.responseStatus.trim() || DEFAULT_RESPONSE_STATUS
      : existing.responseStatus || DEFAULT_RESPONSE_STATUS;

  if (partial.type !== undefined) {
    await ensureListOption("touchpointTypes", type);
  }
  if (partial.status !== undefined) {
    await ensureListOption("touchpointStatuses", status);
  }
  if (partial.responseStatus !== undefined) {
    await ensureListOption("responseStatuses", responseStatus);
  }

  await database.leadTouchpoints.update(id, {
    channel:
      partial.channel !== undefined
        ? normalizeChannel(partial.channel)
        : existing.channel,
    type,
    purpose:
      partial.purpose !== undefined
        ? partial.purpose.trim()
        : existing.purpose ?? "",
    status,
    responseStatus,
    templateId:
      partial.templateId !== undefined
        ? partial.templateId
        : existing.templateId,
    context:
      partial.context !== undefined
        ? partial.context.trim()
        : existing.context,
    occurredAt:
      partial.occurredAt !== undefined
        ? partial.occurredAt
        : existing.occurredAt,
  });

  const updatedTouchpoint: LeadTouchpoint = {
    ...existing,
    ...partial,
    id,
    channel: partial.channel !== undefined ? normalizeChannel(partial.channel) : existing.channel,
    type,
    status,
    responseStatus,
  };
  if (isInitialSentMessage(updatedTouchpoint) && !isReplied(updatedTouchpoint)) {
    const lead = await database.leads.get(existing.leadId);
    if (lead) {
      const settings = await getListSettings();
      const delay = resolveFollowUpDelayDays(lead, settings.followUpDelayDays);
      await database.leads.update(existing.leadId, {
        nextFollowUpDate: "",
        scheduledFirstFollowUpDate: getFirstFollowUpDate(updatedTouchpoint.occurredAt, delay),
        scheduledFirstFollowUpTouchpointId: id,
      });
    }
  } else {
    const lead = await database.leads.get(existing.leadId);
    if (
      isCompletedFollowUpTouchpoint(updatedTouchpoint) ||
      lead?.scheduledFirstFollowUpTouchpointId === id
    ) {
      await database.leads.update(existing.leadId, {
        scheduledFirstFollowUpDate: "",
        scheduledFirstFollowUpTouchpointId: undefined,
      });
    }
  }

  if (options.updateLeadStatus !== false) {
    await evaluateLeadStatus(existing.leadId);
  }
  await logActivity("lead", existing.leadId, "Touchpoint Updated");
}

export async function deleteTouchpoint(id: number): Promise<void> {
  const database = getDB();
  await database.transaction(
    "rw",
    [
      database.leadTouchpoints,
      database.leadActionLeads,
      database.leads,
      database.listSettings,
      database.activityLogs,
    ],
    async () => {
      const existing = await database.leadTouchpoints.get(id);
      if (!existing) return;
      await database.leadActionLeads
        .where("sourceTouchpointId")
        .equals(id)
        .modify({ sourceTouchpointId: null, updatedAt: Date.now() });
      await database.leadTouchpoints.delete(id);
      await evaluateLeadStatus(existing.leadId);
      await logActivity("lead", existing.leadId, "Touchpoint Deleted");
    },
  );
}

export function matchesLeadTouchpointQuery(
  lead: LeadWithTouchpoints,
  query: string,
): boolean {
  const lower = query.toLowerCase().trim();
  if (!lower) return true;

  if (lead.name.toLowerCase().includes(lower)) return true;
  if (lead.role.toLowerCase().includes(lower)) return true;
  if (lead.channel.toLowerCase().includes(lower)) return true;

  return lead.touchpoints.some(
    (touchpoint) =>
      touchpoint.context.toLowerCase().includes(lower) ||
      (touchpoint.purpose ?? "").toLowerCase().includes(lower) ||
      touchpoint.channel.toLowerCase().includes(lower) ||
      touchpoint.type.toLowerCase().includes(lower) ||
      touchpoint.status.toLowerCase().includes(lower) ||
      (touchpoint.responseStatus ?? "").toLowerCase().includes(lower),
  );
}

export function leadHasTouchpointInWeek(
  lead: LeadWithTouchpoints,
  weekStart: string,
): boolean {
  return lead.touchpoints.some((touchpoint) =>
    isTimestampInWeek(touchpoint.occurredAt, weekStart),
  );
}

export async function getRecentTouchpoints(
  limit = 5,
): Promise<(LeadTouchpoint & { lead?: Lead })[]> {
  const database = getDB();
  const touchpoints = await database.leadTouchpoints
    .orderBy("occurredAt")
    .reverse()
    .limit(limit)
    .toArray();

  const leadIds = [...new Set(touchpoints.map((tp) => tp.leadId))];
  const leads = await database.leads.bulkGet(leadIds);
  const leadMap = new Map<number, Lead>();
  for (const lead of leads) {
    if (lead?.id !== undefined) {
      leadMap.set(lead.id, lead);
    }
  }

  return touchpoints.map((touchpoint) => ({
    ...touchpoint,
    lead: leadMap.get(touchpoint.leadId),
  }));
}

export function countTouchpointsInWeek(
  leads: LeadWithTouchpoints[],
  weekStart: string,
): { total: number; linkedIn: number; x: number; email: number } {
  let total = 0;
  let linkedIn = 0;
  let x = 0;
  let email = 0;

  for (const lead of leads) {
    for (const touchpoint of lead.touchpoints) {
      if (!isTimestampInWeek(touchpoint.occurredAt, weekStart)) continue;
      total += 1;
      if (touchpoint.channel === "LinkedIn") linkedIn += 1;
      if (touchpoint.channel === "X") x += 1;
      if (touchpoint.channel === "Email") email += 1;
    }
  }

  return { total, linkedIn, x, email };
}
