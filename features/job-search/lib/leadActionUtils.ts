import type { LeadActionStatus, LeadActionWithLead } from "../types";

export const LEAD_ACTION_STATUSES: {
  value: LeadActionStatus;
  label: string;
}[] = [
  { value: "open", label: "Open" },
  { value: "inProgress", label: "In progress" },
  { value: "done", label: "Done" },
  { value: "cancelled", label: "Cancelled" },
];

export type LeadActionDueFilter =
  | "all"
  | "overdue"
  | "today"
  | "upcoming"
  | "no-date";

export function resolveLeadActionCompletedAt(
  currentStatus: LeadActionStatus,
  currentCompletedAt: number | null,
  nextStatus: LeadActionStatus,
  now: number,
): number | null {
  if (nextStatus !== "done") return null;
  return currentStatus === "done" && currentCompletedAt !== null
    ? currentCompletedAt
    : now;
}

export function sortLeadActions(
  actions: LeadActionWithLead[],
): LeadActionWithLead[] {
  return [...actions].sort((a, b) => {
    if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
      return a.dueDate.localeCompare(b.dueDate);
    }
    if (a.dueDate !== b.dueDate) return a.dueDate ? -1 : 1;
    return a.createdAt - b.createdAt;
  });
}

export function getLeadActionDueCategory(
  dueDate: string,
  today: string,
): Exclude<LeadActionDueFilter, "all"> {
  if (!dueDate) return "no-date";
  if (dueDate < today) return "overdue";
  if (dueDate === today) return "today";
  return "upcoming";
}

export function matchesLeadActionQuery(
  action: LeadActionWithLead,
  query: string,
): boolean {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) return true;
  return [
    action.action.title,
    action.action.details,
    action.lead.name,
    action.lead.role,
    action.companyName,
  ].some((value) => value.toLocaleLowerCase().includes(normalizedQuery));
}
