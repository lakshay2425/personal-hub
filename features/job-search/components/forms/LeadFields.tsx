"use client";

import { LEAD_CHANNELS } from "../../constants";
import type { Lead } from "../../types";
import { CreatableSelectInput } from "./CreatableSelectInput";
import { FormField, SelectInput, TextArea, TextInput } from "./FormFields";

export type LeadFormValues = Pick<
  Lead,
  | "name"
  | "role"
  | "email"
  | "contactNumber"
  | "linkedin"
  | "xProfile"
  | "channel"
  | "notes"
  | "isAlumni"
  | "nextFollowUpDate"
  | "followUpDelayDays"
>;

interface LeadFieldsProps {
  value: LeadFormValues;
  onChange: (value: LeadFormValues) => void;
  roleOptions: string[];
  nameError?: string;
  nameRequired?: boolean;
  alumniLabel?: string;
}

export function LeadFields({
  value,
  onChange,
  roleOptions,
  nameError,
  nameRequired = true,
  alumniLabel = "College alumni",
}: LeadFieldsProps) {
  const update = <K extends keyof LeadFormValues>(
    key: K,
    nextValue: LeadFormValues[K],
  ) => onChange({ ...value, [key]: nextValue });

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField label="Name" required={nameRequired}>
        <TextInput
          value={value.name}
          onChange={(next) => update("name", next)}
          placeholder="John Doe"
          required={nameRequired}
        />
        {nameError ? (
          <p className="mt-1 text-xs text-red-600 dark:text-red-400">
            {nameError}
          </p>
        ) : null}
      </FormField>
      <FormField label="Role">
        <CreatableSelectInput
          value={value.role}
          onChange={(next) => {
            const normalized = next.trim().replace(/\s+/g, " ").toLocaleLowerCase();
            const existing = roleOptions.find(
              (role) =>
                role.trim().replace(/\s+/g, " ").toLocaleLowerCase() ===
                normalized,
            );
            update("role", existing ?? next);
          }}
          options={roleOptions}
          recentSelectionKey="job-search-recent-roles"
          placeholder="Select role..."
          createLabel="Add new role..."
          newValuePlaceholder="Enter role title"
        />
      </FormField>
      <FormField label="Email">
        <TextInput
          value={value.email}
          onChange={(next) => update("email", next)}
          placeholder="john@example.com"
          type="email"
        />
      </FormField>
      <FormField label="Contact number">
        <TextInput
          value={value.contactNumber ?? ""}
          onChange={(next) => update("contactNumber", next)}
          placeholder="+1 555 123 4567"
          type="tel"
        />
      </FormField>
      <FormField label="LinkedIn Profile">
        <TextInput
          value={value.linkedin}
          onChange={(next) => update("linkedin", next)}
          placeholder="https://linkedin.com/in/..."
          type="url"
        />
      </FormField>
      <FormField label="X Profile">
        <TextInput
          value={value.xProfile}
          onChange={(next) => update("xProfile", next)}
          placeholder="https://x.com/username"
          type="url"
        />
      </FormField>
      <FormField label="Channel" required>
        <SelectInput
          value={value.channel}
          onChange={(next) => update("channel", next as Lead["channel"])}
          options={LEAD_CHANNELS.map((channel) => ({
            value: channel,
            label: channel,
          }))}
          required
        />
      </FormField>
      <FormField label="Follow-up delay override (days)">
        <input
          type="number"
          min="1"
          max="365"
          step="1"
          value={value.followUpDelayDays ?? ""}
          onChange={(event) => update("followUpDelayDays", event.target.value ? Number(event.target.value) : undefined)}
          placeholder="Use default"
          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-50"
        />
        <p className="mt-1 text-xs text-zinc-500">Leave blank to use the default from Settings.</p>
      </FormField>
      <label className="flex items-center gap-2 self-end pb-2 text-sm text-zinc-700 dark:text-zinc-300">
        <input
          type="checkbox"
          checked={value.isAlumni}
          onChange={(event) => update("isAlumni", event.target.checked)}
          className="rounded border-zinc-300 dark:border-zinc-600"
        />
        {alumniLabel}
      </label>
      <div className="sm:col-span-2">
        <FormField label="Notes">
          <TextArea
            value={value.notes}
            onChange={(next) => update("notes", next)}
          />
        </FormField>
      </div>
    </div>
  );
}
