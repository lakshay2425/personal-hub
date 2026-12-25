"use client";

import type { ReactNode } from "react";

import { Modal } from "@/components/ui/Modal";

import { normalizeProfileUrl } from "../lib/leadProfileUtils";
import type { Company } from "../types";

interface CompanyInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  company: Company | null;
}

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
        {label}
      </dt>
      <dd className="mt-1 text-sm text-zinc-900 dark:text-zinc-50">{value}</dd>
    </div>
  );
}

export function CompanyInfoModal({
  isOpen,
  onClose,
  company,
}: CompanyInfoModalProps) {
  if (!company) return null;

  const website = company.website.trim();
  const websiteUrl = website ? normalizeProfileUrl(website) : "";
  const linkedin = company.linkedin.trim();
  const linkedinUrl = linkedin ? normalizeProfileUrl(linkedin) : "";

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={company.companyName}
      size="md"
    >
      {company.sector.trim() || websiteUrl || linkedinUrl || company.notes.trim() || (company.contextPoints?.length ?? 0) > 0 ? (
        <dl className="space-y-4">
          {company.sector.trim() ? (
            <InfoRow label="Sector" value={company.sector.trim()} />
          ) : null}
          {linkedinUrl ? (
            <InfoRow
              label="LinkedIn page"
              value={
                <a
                  href={linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-all text-blue-600 hover:underline dark:text-blue-400"
                >
                  {linkedin}
                </a>
              }
            />
          ) : null}
          {websiteUrl ? (
            <InfoRow
              label="Website"
              value={
                <a
                  href={websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-all text-blue-600 hover:underline dark:text-blue-400"
                >
                  {website}
                </a>
              }
            />
          ) : null}
          {company.notes.trim() ? (
            <InfoRow
              label="Notes"
              value={
                <span className="whitespace-pre-wrap">{company.notes}</span>
              }
            />
          ) : null}
          {company.contextPoints?.length ? (
            <div>
              <dt className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Company context
              </dt>
              <dd>
                <ul className="mt-2 space-y-3">
                  {[...company.contextPoints]
                    .sort((a, b) => b.createdAt - a.createdAt)
                    .map((point, index) => (
                      <li key={`${point.createdAt}-${index}`}>
                        <p className="whitespace-pre-wrap text-sm text-zinc-900 dark:text-zinc-50">
                          {point.text}
                        </p>
                        <time
                          dateTime={new Date(point.createdAt).toISOString()}
                          className="mt-0.5 block text-xs text-zinc-500 dark:text-zinc-400"
                        >
                          Added {new Date(point.createdAt).toLocaleDateString()}
                        </time>
                      </li>
                    ))}
                </ul>
              </dd>
            </div>
          ) : null}
        </dl>
      ) : (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          No extra details yet.
        </p>
      )}

      <div className="mt-6 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          Close
        </button>
      </div>
    </Modal>
  );
}
