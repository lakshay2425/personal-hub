"use client";

import { useState } from "react";

import { Modal } from "@/components/ui/Modal";

import type {
  CreateLeadActionInput,
} from "../../repositories/leadActionsRepository";
import type {
  Lead,
  LeadAction,
  LeadTouchpoint,
} from "../../types";

interface LeadOption {
  lead: Lead & { id: number };
  companyName: string;
}

interface LeadActionFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  leadOptions: LeadOption[];
  initialLeadId?: number;
  initialLeadIds?: number[];
  allowLeadSelection?: boolean;
  sourceTouchpoints?: LeadTouchpoint[];
  action?: LeadAction | null;
  onCreate: (input: CreateLeadActionInput) => Promise<void>;
  onUpdate: (
    actionId: number,
    data: Pick<LeadAction, "title" | "details">,
    leadIds?: number[],
  ) => Promise<void>;
}

function LeadActionFormFields({
  onClose,
  leadOptions,
  initialLeadId,
  initialLeadIds,
  allowLeadSelection = false,
  sourceTouchpoints = [],
  action,
  onCreate,
  onUpdate,
}: Omit<LeadActionFormModalProps, "isOpen">) {
  const [title, setTitle] = useState(action?.title ?? "");
  const [details, setDetails] = useState(action?.details ?? "");
  const [dueDate, setDueDate] = useState("");
  const [sourceTouchpointId, setSourceTouchpointId] = useState("");
  const [selectedLeadIds, setSelectedLeadIds] = useState<number[]>(
    initialLeadIds ?? (initialLeadId === undefined ? [] : [initialLeadId]),
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isEditing = Boolean(action?.id);
  const selectedLead = leadOptions.find(
    (option) => option.lead.id === initialLeadId,
  );

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      if (isEditing && action?.id) {
        await onUpdate(
          action.id,
          { title, details },
          allowLeadSelection ? selectedLeadIds : undefined,
        );
      } else {
        await onCreate({
          title,
          details,
          leadLinks: selectedLeadIds.map((leadId) => ({
            leadId,
            dueDate,
            sourceTouchpointId:
              initialLeadId === leadId && sourceTouchpointId
                ? Number(sourceTouchpointId)
                : null,
          })),
        });
      }
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
      <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
        Task
        <input
          required
          autoFocus
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Write and share the blog"
          className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-50"
        />
      </label>

      <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
        Details
        <textarea
          rows={3}
          value={details}
          onChange={(event) => setDetails(event.target.value)}
          placeholder="Optional context or deliverable notes"
          className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-50"
        />
      </label>

      {(!isEditing && initialLeadId === undefined) ||
      (isEditing && allowLeadSelection) ? (
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Link this task to leads
          </legend>
          <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-zinc-200 p-2 dark:border-zinc-700">
            {leadOptions.map(({ lead, companyName }) => (
              <label
                key={lead.id}
                className="flex cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800"
              >
                <input
                  type="checkbox"
                  checked={selectedLeadIds.includes(lead.id)}
                  onChange={(event) =>
                    setSelectedLeadIds((current) =>
                      event.target.checked
                        ? [...current, lead.id]
                        : current.filter((id) => id !== lead.id),
                    )
                  }
                  className="mt-1"
                />
                <span>
                  <span className="block text-zinc-900 dark:text-zinc-50">
                    {lead.name}
                  </span>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    {companyName}
                  </span>
                </span>
              </label>
            ))}
            {leadOptions.length === 0 ? (
              <p className="px-2 py-3 text-sm text-zinc-500 dark:text-zinc-400">
                Add a lead before creating an action.
              </p>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            The task is stored once; each linked lead has its own status.
          </p>
        </fieldset>
      ) : null}

      {!isEditing ? (
        <>
          {selectedLead ? (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Linked to {selectedLead.lead.name} at {selectedLead.companyName}
            </p>
          ) : null}
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Due date (optional)
            <input
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-50"
            />
          </label>
          {initialLeadId !== undefined ? (
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Promise made in touchpoint (optional)
              <select
                value={sourceTouchpointId}
                onChange={(event) => setSourceTouchpointId(event.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-50"
              >
                <option value="">No linked touchpoint</option>
                {sourceTouchpoints.map((touchpoint) => (
                  <option key={touchpoint.id} value={touchpoint.id}>
                    {new Date(touchpoint.occurredAt).toLocaleDateString()} ·{" "}
                    {touchpoint.channel} · {touchpoint.type}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </>
      ) : null}

      <div className="flex flex-col-reverse gap-2 border-t border-zinc-200 pt-4 sm:flex-row sm:justify-end dark:border-zinc-700">
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={
            isSubmitting ||
            ((!isEditing || allowLeadSelection) &&
              selectedLeadIds.length === 0)
          }
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
        >
          {isSubmitting
            ? "Saving..."
            : isEditing
              ? "Save task"
              : "Add task"}
        </button>
      </div>
    </form>
  );
}

export function LeadActionFormModal(props: LeadActionFormModalProps) {
  return (
    <Modal
      isOpen={props.isOpen}
      onClose={props.onClose}
      title={props.action ? "Edit shared task" : "Add action"}
      size="lg"
    >
      <LeadActionFormFields
        key={`${props.action?.id ?? "new"}:${props.initialLeadId ?? "any"}`}
        {...props}
      />
    </Modal>
  );
}
