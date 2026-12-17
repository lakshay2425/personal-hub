"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";

import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/features/job-search/components/EmptyState";
import { LeadActionFormModal } from "@/features/job-search/components/forms/LeadActionFormModal";
import { LoadingState } from "@/features/job-search/components/LoadingState";
import { PageHeader } from "@/features/job-search/components/PageHeader";
import { useCompanies } from "@/features/job-search/hooks/useCompanies";
import { useLeadActions } from "@/features/job-search/hooks/useLeadActions";
import { useLeads } from "@/features/job-search/hooks/useLeads";
import {
  getLeadActionDueCategory,
  LEAD_ACTION_STATUSES,
  matchesLeadActionQuery,
  sortLeadActions,
  type LeadActionDueFilter,
} from "@/features/job-search/lib/leadActionUtils";
import { getTodayDateString } from "@/features/job-search/lib/dateUtils";
import type {
  LeadAction,
  LeadActionWithLead,
} from "@/features/job-search/types";

type DeleteTarget =
  | { type: "link"; action: LeadActionWithLead }
  | { type: "task"; action: LeadAction };

const fieldClassName =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-50";

export default function ActionsPage() {
  const { actions, isLoading, addAction, editAction, editActionLead, removeActionLead, removeAction } =
    useLeadActions();
  const { leads, isLoading: isLoadingLeads } = useLeads();
  const { companies, isLoading: isLoadingCompanies } = useCompanies();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("active");
  const [dueFilter, setDueFilter] = useState<LeadActionDueFilter>("all");
  const [leadFilter, setLeadFilter] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingAction, setEditingAction] = useState<LeadAction | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const today = getTodayDateString();

  const companyById = useMemo(
    () => new Map(companies.map((company) => [company.id!, company])),
    [companies],
  );
  const leadOptions = useMemo(
    () =>
      leads
        .filter((lead): lead is typeof lead & { id: number } =>
          Number.isInteger(lead.id),
        )
        .map((lead) => ({
          lead,
          companyName: companyById.get(lead.companyId)?.companyName ?? "Unknown company",
        })),
    [leads, companyById],
  );

  const filteredActions = useMemo(() => {
    let result = actions;
    if (statusFilter === "active") {
      result = result.filter(
        (action) => action.status === "open" || action.status === "inProgress",
      );
    } else if (statusFilter !== "all") {
      result = result.filter((action) => action.status === statusFilter);
    }
    if (dueFilter !== "all") {
      result = result.filter(
        (action) =>
          getLeadActionDueCategory(action.dueDate, today) === dueFilter,
      );
    }
    if (leadFilter) {
      result = result.filter(
        (action) => action.leadId === Number(leadFilter),
      );
    }
    if (search.trim()) {
      result = result.filter((action) =>
        matchesLeadActionQuery(action, search),
      );
    }
    return sortLeadActions(result);
  }, [actions, statusFilter, dueFilter, leadFilter, search, today]);

  const handleCreate = async (
    input: Parameters<typeof addAction>[0],
  ) => {
    try {
      await addAction(input);
      toast.success("Action added");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add action");
      throw error;
    }
  };

  const handleUpdate = async (
    actionId: number,
    data: Pick<LeadAction, "title" | "details">,
    leadIds?: number[],
  ) => {
    try {
      await editAction(actionId, data, leadIds);
      toast.success("Shared task updated");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not update task",
      );
      throw error;
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      if (deleteTarget.type === "link") {
        await removeActionLead(deleteTarget.action.id);
        toast.success("Action unlinked from lead");
      } else {
        await removeAction(deleteTarget.action.id!);
        toast.success("Task deleted from all linked leads");
      }
      setDeleteTarget(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete");
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading || isLoadingLeads || isLoadingCompanies) {
    return <LoadingState message="Loading actions..." />;
  }

  return (
    <div>
      <PageHeader
        title="Actions"
        description="Track commitments across leads. A shared task is stored once, with a separate status for each lead."
        action={
          <button
            type="button"
            onClick={() => {
              setEditingAction(null);
              setIsFormOpen(true);
            }}
            className="w-full rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 sm:w-auto dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Add action
          </button>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search task, details, lead, or company..."
          className={fieldClassName}
        />
        <select
          aria-label="Filter actions by status"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className={fieldClassName}
        >
          <option value="active">Outstanding</option>
          <option value="all">All statuses</option>
          {LEAD_ACTION_STATUSES.map((status) => (
            <option key={status.value} value={status.value}>
              {status.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter actions by due date"
          value={dueFilter}
          onChange={(event) =>
            setDueFilter(event.target.value as LeadActionDueFilter)
          }
          className={fieldClassName}
        >
          <option value="all">All due dates</option>
          <option value="overdue">Overdue</option>
          <option value="today">Due today</option>
          <option value="upcoming">Upcoming</option>
          <option value="no-date">No due date</option>
        </select>
        <select
          aria-label="Filter actions by lead"
          value={leadFilter}
          onChange={(event) => setLeadFilter(event.target.value)}
          className={fieldClassName}
        >
          <option value="">All leads</option>
          {leadOptions.map(({ lead, companyName }) => (
            <option key={lead.id} value={lead.id}>
              {lead.name} · {companyName}
            </option>
          ))}
        </select>
      </div>

      {actions.length === 0 ? (
        <EmptyState
          title="No actions yet"
          description="Add a commitment once and link it to one or more leads."
          action={
            <button
              type="button"
              onClick={() => setIsFormOpen(true)}
              disabled={leads.length === 0}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900"
            >
              Add action
            </button>
          }
        />
      ) : filteredActions.length === 0 ? (
        <EmptyState
          title="No actions match these filters"
          description="Try changing the status, due date, lead, or search filters."
        />
      ) : (
        <div className="space-y-3">
          {filteredActions.map((action) => (
            <article
              key={action.id}
              className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <h2 className="break-words font-medium text-zinc-900 dark:text-zinc-50">
                    {action.action.title}
                  </h2>
                  {action.action.details ? (
                    <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-600 dark:text-zinc-400">
                      {action.action.details}
                    </p>
                  ) : null}
                  <p className="mt-2 text-sm">
                    <Link
                      href={`/job-search/leads?leadId=${action.leadId}`}
                      className="font-medium text-blue-700 hover:underline dark:text-blue-300"
                    >
                      {action.lead.name}
                    </Link>
                    <span className="text-zinc-500 dark:text-zinc-400">
                      {" "}· {action.companyName}
                    </span>
                  </p>
                  {action.sourceTouchpoint ? (
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      Linked touchpoint: {action.sourceTouchpoint.channel} ·{" "}
                      {action.sourceTouchpoint.type}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Status for ${action.action.title} and ${action.lead.name}`}
                    value={action.status}
                    onChange={(event) =>
                      void editActionLead(action.id, {
                        status: event.target.value as LeadActionWithLead["status"],
                      }).catch((error: unknown) =>
                        toast.error(
                          error instanceof Error
                            ? error.message
                            : "Could not update status",
                        ),
                      )
                    }
                    className="rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-50"
                  >
                    {LEAD_ACTION_STATUSES.map((status) => (
                      <option key={status.value} value={status.value}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    aria-label={`Due date for ${action.action.title} and ${action.lead.name}`}
                    value={action.dueDate}
                    onChange={(event) =>
                      void editActionLead(action.id, {
                        dueDate: event.target.value,
                      }).catch((error: unknown) =>
                        toast.error(
                          error instanceof Error
                            ? error.message
                            : "Could not update due date",
                        ),
                      )
                    }
                    className="rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-50"
                  />
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    setEditingAction(action.action);
                    setIsFormOpen(true);
                  }}
                  className="text-xs font-medium text-zinc-600 hover:underline dark:text-zinc-400"
                >
                  Edit shared task / linked leads
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget({ type: "link", action })}
                  className="text-xs font-medium text-zinc-600 hover:underline dark:text-zinc-400"
                >
                  Unlink from this lead
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({ type: "task", action: action.action })
                  }
                  className="text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                >
                  Delete task for all leads
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <LeadActionFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingAction(null);
        }}
        leadOptions={leadOptions}
        action={editingAction}
        initialLeadIds={
          editingAction?.id
            ? actions
                .filter((action) => action.actionId === editingAction.id)
                .map((action) => action.leadId)
            : undefined
        }
        allowLeadSelection={Boolean(editingAction)}
        onCreate={handleCreate}
        onUpdate={handleUpdate}
      />

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title={
          deleteTarget?.type === "task"
            ? "Delete shared task"
            : "Unlink action"
        }
        message={
          deleteTarget?.type === "task"
            ? `Delete "${deleteTarget.action.title}" and all of its lead links? This cannot be undone.`
            : `Unlink "${deleteTarget?.action.action.title}" from ${deleteTarget?.action.lead.name}? The shared task remains linked to other leads.`
        }
        confirmLabel={deleteTarget?.type === "task" ? "Delete task" : "Unlink"}
        loadingLabel={isDeleting ? "Working..." : undefined}
        isLoading={isDeleting}
      />
    </div>
  );
}
