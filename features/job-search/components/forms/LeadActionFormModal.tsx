"use client";

import { useState } from "react";

import { Modal } from "@/components/ui/Modal";

import type {
  CreateLeadActionInput,
} from "../../repositories/leadActionsRepository";
import type { LeadAction } from "../../types";

interface LeadActionFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  action?: LeadAction | null;
  onCreate?: (input: CreateLeadActionInput) => Promise<void>;
  onUpdate: (
    actionId: number,
    data: Pick<LeadAction, "title" | "details">,
  ) => Promise<void>;
}

function LeadActionFormFields({
  onClose,
  action,
  onCreate,
  onUpdate,
}: Omit<LeadActionFormModalProps, "isOpen">) {
  const [title, setTitle] = useState(action?.title ?? "");
  const [details, setDetails] = useState(action?.details ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isEditing = Boolean(action?.id);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      if (isEditing && action?.id) {
        await onUpdate(action.id, { title, details });
      } else {
        if (!onCreate) throw new Error("Task creation is unavailable");
        await onCreate({ title, details });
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
          disabled={isSubmitting}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
        >
          {isSubmitting
            ? "Saving..."
            : isEditing
              ? "Save task"
              : "Create task"}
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
      title={props.action ? "Edit task" : "Create task"}
      size="lg"
    >
      <LeadActionFormFields
        key={props.action?.id ?? "new"}
        {...props}
      />
    </Modal>
  );
}
