"use client";

import { useEffect, useState } from "react";

import { Modal } from "@/components/ui/Modal";

import { getUniqueSectors } from "../../repositories/companiesRepository";
import type { Company, CompanyContextPoint } from "../../types";
import { CreatableSelectInput } from "./CreatableSelectInput";
import {
  FormActions,
  FormField,
  TextArea,
  TextInput,
} from "./FormFields";

interface CompanyFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (
    data: Omit<Company, "id" | "createdAt" | "updatedAt">,
  ) => Promise<void>;
  company?: Company | null;
}

interface CompanyFormFieldsProps {
  company?: Company | null;
  onClose: () => void;
  onSubmit: (
    data: Omit<Company, "id" | "createdAt" | "updatedAt">,
  ) => Promise<void>;
}

function CompanyFormFields({
  company,
  onClose,
  onSubmit,
}: CompanyFormFieldsProps) {
  const [companyName, setCompanyName] = useState(company?.companyName ?? "");
  const [sector, setSector] = useState(company?.sector ?? "");
  const [website, setWebsite] = useState(company?.website ?? "");
  const [linkedin, setLinkedin] = useState(company?.linkedin ?? "");
  const [notes, setNotes] = useState(company?.notes ?? "");
  const [contextPoints, setContextPoints] = useState<CompanyContextPoint[]>(
    company?.contextPoints ?? [],
  );
  const [newContextPoint, setNewContextPoint] = useState("");
  const [sectorOptions, setSectorOptions] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadSectors() {
      const sectors = await getUniqueSectors();
      if (!cancelled) {
        setSectorOptions(sectors);
      }
    }

    void loadSectors();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await onSubmit({ companyName, sector, website, linkedin, notes, contextPoints });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="space-y-4">
        <FormField label="Company Name" required>
          <TextInput
            value={companyName}
            onChange={setCompanyName}
            placeholder="Acme Inc."
            required
          />
        </FormField>
        <FormField label="Sector">
          <CreatableSelectInput
            value={sector}
            onChange={setSector}
            options={sectorOptions}
            placeholder="Select sector..."
            createLabel="Add new sector..."
            newValuePlaceholder="Enter sector name"
          />
        </FormField>
        <FormField label="Website">
          <TextInput
            value={website}
            onChange={setWebsite}
            placeholder="https://example.com"
            type="url"
          />
        </FormField>
        <FormField label="LinkedIn page">
          <TextInput
            value={linkedin}
            onChange={setLinkedin}
            placeholder="https://linkedin.com/company/..."
            type="url"
          />
        </FormField>
        <FormField label="Notes">
          <TextArea
            value={notes}
            onChange={setNotes}
            placeholder="Additional notes..."
          />
        </FormField>
        <section className="space-y-3 border-t border-zinc-200 pt-4 dark:border-zinc-700">
          <div>
            <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
              Company context
            </h3>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Add dated facts to reference when writing outreach messages.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <TextInput
              value={newContextPoint}
              onChange={setNewContextPoint}
              placeholder="e.g. The company has no employee referral process"
            />
            <button
              type="button"
              onClick={() => {
                const text = newContextPoint.trim();
                if (!text) return;
                setContextPoints((current) => [
                  ...current,
                  { text, createdAt: Date.now() },
                ]);
                setNewContextPoint("");
              }}
              disabled={!newContextPoint.trim()}
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 disabled:opacity-50 dark:border-zinc-600 dark:text-zinc-300"
            >
              Add point
            </button>
          </div>
          {contextPoints.length > 0 ? (
            <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-700 dark:border-zinc-700">
              {contextPoints.map((point, index) => (
                <li key={`${point.createdAt}-${index}`} className="flex items-start gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="whitespace-pre-wrap text-sm text-zinc-800 dark:text-zinc-200">
                      {point.text}
                    </p>
                    <time
                      dateTime={new Date(point.createdAt).toISOString()}
                      className="mt-1 block text-xs text-zinc-500 dark:text-zinc-400"
                    >
                      Added {new Date(point.createdAt).toLocaleDateString()}
                    </time>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setContextPoints((current) =>
                        current.filter((_, pointIndex) => pointIndex !== index),
                      )
                    }
                    aria-label={`Remove context point: ${point.text}`}
                    className="shrink-0 text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              No context points added.
            </p>
          )}
        </section>
      </div>
      <FormActions
        onCancel={onClose}
        submitLabel={company ? "Save Changes" : "Add Company"}
        isSubmitting={isSubmitting}
      />
    </form>
  );
}

export function CompanyFormModal({
  isOpen,
  onClose,
  onSubmit,
  company,
}: CompanyFormModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={company ? "Edit Company" : "Add Company"}
    >
      <CompanyFormFields
        key={company?.id ?? "create"}
        company={company}
        onClose={onClose}
        onSubmit={onSubmit}
      />
    </Modal>
  );
}
