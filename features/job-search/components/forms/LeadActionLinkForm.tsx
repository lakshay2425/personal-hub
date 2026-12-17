"use client";

import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import type {
  Lead,
  LeadAction,
  LeadActionWithLead,
} from "../../types";
import type { LinkLeadActionInput } from "../../repositories/leadActionsRepository";

interface LeadOption {
  lead: Lead & { id: number };
  companyName: string;
}

interface LeadActionLinkFormProps {
  tasks: Array<LeadAction & { id: number }>;
  leadOptions: LeadOption[];
  existingLinks: LeadActionWithLead[];
  onLink: (input: LinkLeadActionInput) => Promise<number>;
}

export default function LeadActionLinkForm({
  tasks,
  leadOptions,
  existingLinks,
  onLink,
}: LeadActionLinkFormProps) {
  const [actionId, setActionId] = useState("");
  const [leadId, setLeadId] = useState<number | null>(null);
  const [leadSearch, setLeadSearch] = useState("");
  const [isLeadSearchOpen, setIsLeadSearchOpen] = useState(false);
  const [dueDate, setDueDate] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedLead = leadOptions.find(
    (option) => option.lead.id === leadId,
  );
  const matchingLeads = useMemo(() => {
    const query = leadSearch.trim().toLocaleLowerCase();
    if (query.length < 2) return [];

    return leadOptions
      .filter(({ lead, companyName }) =>
        `${lead.name} ${lead.role ?? ""} ${companyName}`
          .toLocaleLowerCase()
          .includes(query),
      )
      .slice(0, 8);
  }, [leadOptions, leadSearch]);

  const selectedTask = tasks.find((task) => String(task.id) === actionId);
  const alreadyLinked =
    selectedTask !== undefined &&
    leadId !== null &&
    existingLinks.some(
      (link) => link.actionId === selectedTask.id && link.leadId === leadId,
    );

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedTask || leadId === null || alreadyLinked) return;

    setIsSubmitting(true);
    try {
      await onLink({
        actionId: selectedTask.id,
        leadId,
        dueDate,
      });
      toast.success("Task linked to lead");
      setActionId("");
      setLeadId(null);
      setLeadSearch("");
      setDueDate("");
    } catch (error) {
      console.error("Failed to link task to lead:", error);
      toast.error("Failed to link task to lead");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-lg border border-zinc-200 p-4 dark:border-zinc-700"
    >
      <div>
        <h3 className="font-medium text-zinc-900 dark:text-zinc-50">
          Link an existing task
        </h3>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Tasks are created separately. Choose a task, then search for the lead
          to associate it with.
        </p>
      </div>

      <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
        Task
        <select
          value={actionId}
          onChange={(event) => setActionId(event.target.value)}
          required
          className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-50"
        >
          <option value="">Select a task</option>
          {tasks.map((task) => (
            <option key={task.id} value={task.id}>
              {task.title}
            </option>
          ))}
        </select>
        {tasks.length === 0 ? (
          <span className="mt-1 block text-xs text-zinc-500 dark:text-zinc-400">
            Create a task in the first tab before linking it.
          </span>
        ) : null}
      </label>

      <div className="relative">
        <label
          htmlFor="lead-action-link-lead-search"
          className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
        >
          Search for a lead
        </label>
        <input
          id="lead-action-link-lead-search"
          type="search"
          value={leadSearch}
          onChange={(event) => {
            setLeadSearch(event.target.value);
            setLeadId(null);
            setIsLeadSearchOpen(true);
          }}
          onFocus={() => setIsLeadSearchOpen(true)}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isLeadSearchOpen && matchingLeads.length > 0}
          aria-controls="lead-action-link-options"
          placeholder="Search by name, role, or company..."
          autoComplete="off"
          className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-50"
        />
        {isLeadSearchOpen && matchingLeads.length > 0 ? (
          <ul
            id="lead-action-link-options"
            role="listbox"
            className="absolute z-10 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-zinc-200 bg-white p-1 shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
          >
            {matchingLeads.map(({ lead, companyName }) => (
              <li key={lead.id} role="option" aria-selected={false}>
                <button
                  type="button"
                  onClick={() => {
                    setLeadId(lead.id);
                    setLeadSearch("");
                    setIsLeadSearchOpen(false);
                  }}
                  className="w-full rounded-md px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <span className="block text-sm text-zinc-900 dark:text-zinc-50">
                    {lead.name}
                  </span>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    {lead.role ? `${lead.role} · ` : ""}
                    {companyName}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {leadSearch.trim().length >= 2 && matchingLeads.length === 0 ? (
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            No matching leads found.
          </p>
        ) : null}
        {selectedLead ? (
          <div className="mt-2 flex items-center justify-between rounded-md bg-zinc-50 px-3 py-2 text-sm dark:bg-zinc-800">
            <span className="text-zinc-700 dark:text-zinc-300">
              {selectedLead.lead.name} · {selectedLead.companyName}
            </span>
            <button
              type="button"
              onClick={() => setLeadId(null)}
              className="text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Change
            </button>
          </div>
        ) : null}
      </div>

      <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
        Due date (optional)
        <input
          type="date"
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
          className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-50"
        />
      </label>

      {alreadyLinked ? (
        <p role="status" className="text-sm text-amber-700 dark:text-amber-400">
          This task is already linked to the selected lead.
        </p>
      ) : null}

      <button
        type="submit"
        disabled={
          isSubmitting ||
          !selectedTask ||
          leadId === null ||
          alreadyLinked
        }
        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSubmitting ? "Linking..." : "Link task to lead"}
      </button>
    </form>
  );
}
