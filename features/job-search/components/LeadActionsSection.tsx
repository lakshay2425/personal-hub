"use client";

import { useState } from "react";
import toast from "react-hot-toast";

import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LEAD_ACTION_STATUSES } from "../lib/leadActionUtils";
import { useLeadActions } from "../hooks/useLeadActions";
import type {
  Lead,
  LeadAction,
  LeadActionWithLead,
  LeadTouchpoint,
} from "../types";
import { LeadActionFormModal } from "./forms/LeadActionFormModal";

interface LeadActionsSectionProps {
  lead: Lead & { id: number };
  companyName: string;
  touchpoints: LeadTouchpoint[];
}

export function LeadActionsSection({
  lead,
  companyName,
  touchpoints,
}: LeadActionsSectionProps) {
  const {
    actions,
    isLoading,
    addAction,
    editAction,
    editActionLead,
    removeActionLead,
  } = useLeadActions(lead.id);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingAction, setEditingAction] = useState<LeadAction | null>(null);
  const [unlinkingAction, setUnlinkingAction] =
    useState<LeadActionWithLead | null>(null);

  const handleCreate = async (
    input: Parameters<typeof addAction>[0],
  ) => {
    try {
      await addAction(input);
      toast.success("Action added");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not add action",
      );
      throw error;
    }
  };

  const handleUpdate = async (
    actionId: number,
    data: Pick<LeadAction, "title" | "details">,
  ) => {
    try {
      await editAction(actionId, data);
      toast.success("Shared task updated");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not update task",
      );
      throw error;
    }
  };

  const handleStatusChange = async (
    action: LeadActionWithLead,
    status: LeadActionWithLead["status"],
  ) => {
    try {
      await editActionLead(action.id, { status });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not update status",
      );
    }
  };

  const handleUnlink = async () => {
    if (!unlinkingAction) return;
    try {
      await removeActionLead(unlinkingAction.id);
      toast.success("Action unlinked from lead");
      setUnlinkingAction(null);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not unlink action",
      );
    }
  };

  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            Actions
          </h3>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Shared tasks can be linked to more than one lead; status is tracked
            separately for each lead.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingAction(null);
            setIsFormOpen(true);
          }}
          className="shrink-0 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          Add action
        </button>
      </div>

      {isLoading ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Loading actions...
        </p>
      ) : actions.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-200 px-3 py-4 text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
          No actions for this lead yet.
        </p>
      ) : (
        <div className="space-y-2">
          {actions.map((action) => (
            <article
              key={action.id}
              className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-700"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="break-words text-sm font-medium text-zinc-900 dark:text-zinc-50">
                    {action.action.title}
                  </h4>
                  {action.action.details ? (
                    <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-600 dark:text-zinc-400">
                      {action.action.details}
                    </p>
                  ) : null}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAction(action.action);
                      setIsFormOpen(true);
                    }}
                    className="text-xs font-medium text-zinc-600 hover:underline dark:text-zinc-400"
                  >
                    Edit task
                  </button>
                  <button
                    type="button"
                    onClick={() => setUnlinkingAction(action)}
                    className="text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                  >
                    Unlink
                  </button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  Status
                  <select
                    value={action.status}
                    onChange={(event) =>
                      void handleStatusChange(
                        action,
                        event.target.value as LeadActionWithLead["status"],
                      )
                    }
                    className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-800 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100"
                  >
                    {LEAD_ACTION_STATUSES.map((status) => (
                      <option key={status.value} value={status.value}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  Due
                  <input
                    type="date"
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
                    className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-800 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100"
                  />
                </label>
              </div>
              <label className="mt-2 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                Promise made in touchpoint
                <select
                  value={action.sourceTouchpointId ?? ""}
                  onChange={(event) =>
                    void editActionLead(action.id, {
                      sourceTouchpointId: event.target.value
                        ? Number(event.target.value)
                        : null,
                    }).catch((error: unknown) =>
                      toast.error(
                        error instanceof Error
                          ? error.message
                          : "Could not update source touchpoint",
                      ),
                    )
                  }
                  className="max-w-full rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-800 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100"
                >
                  <option value="">No linked touchpoint</option>
                  {touchpoints.map((touchpoint) => (
                    <option key={touchpoint.id} value={touchpoint.id}>
                      {new Date(touchpoint.occurredAt).toLocaleDateString()} ·{" "}
                      {touchpoint.channel} · {touchpoint.type}
                    </option>
                  ))}
                </select>
              </label>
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
        leadOptions={[{ lead, companyName }]}
        initialLeadId={editingAction ? undefined : lead.id}
        sourceTouchpoints={touchpoints}
        action={editingAction}
        onCreate={handleCreate}
        onUpdate={handleUpdate}
      />

      <ConfirmDialog
        isOpen={unlinkingAction !== null}
        onClose={() => setUnlinkingAction(null)}
        onConfirm={() => void handleUnlink()}
        title="Unlink action from lead"
        message={`Unlink "${unlinkingAction?.action.title}" from ${lead.name}? The shared task remains linked to any other leads.`}
        confirmLabel="Unlink"
        loadingLabel="Unlinking..."
      />
    </section>
  );
}
