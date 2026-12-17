"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";

import { DEFAULT_NEW_LEAD_STATUS, isLeadChannel } from "../constants";
import { useCompanies } from "../hooks/useCompanies";
import { useLeads } from "../hooks/useLeads";
import { parseSharedContent, type ShareCapturePrefill } from "../lib/shareCapture";
import type { Company, Lead, LeadChannel } from "../types";
import { CompanyCombobox } from "./forms/CompanyCombobox";
import { FormField, TextArea, TextInput } from "./forms/FormFields";

type CaptureType = "company" | "lead";

interface CompanyDraft {
  companyName: string;
  sector: string;
  website: string;
  linkedin: string;
  notes: string;
}

interface LeadDraft {
  companyId: string;
  name: string;
  linkedin: string;
  xProfile: string;
  channel: LeadChannel;
  notes: string;
}

function isProfileUrl(value: string, domains: string[]): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      domains.some(
        (domain) =>
          url.hostname === domain || url.hostname.endsWith(`.${domain}`),
      )
    );
  } catch {
    return false;
  }
}

function normalizeCompanyName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

function readShare(search: string): ShareCapturePrefill {
  const params = new URLSearchParams(search);
  return parseSharedContent({
    title: params.get("title") ?? "",
    text: params.get("text") ?? "",
    url: params.get("url") ?? "",
  });
}

export function ShareTargetCapture() {
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const initialCapture = readShare(search);
  const router = useRouter();
  const { companies, isLoading: isLoadingCompanies, addCompany } = useCompanies();
  const { isLoading: isLoadingLeads, addLead } = useLeads();
  const [capture, setCapture] = useState(initialCapture);
  const [previousSearch, setPreviousSearch] = useState(search);
  const [captureType, setCaptureType] = useState<CaptureType | null>(null);
  const [company, setCompany] = useState<CompanyDraft>({
    companyName: initialCapture.companyName,
    sector: "",
    website: initialCapture.companyWebsite,
    linkedin: initialCapture.companyLinkedin,
    notes: "",
  });
  const [lead, setLead] = useState<LeadDraft>({
    companyId: "",
    name: initialCapture.leadName,
    linkedin: initialCapture.linkedinUrl,
    xProfile: initialCapture.xProfileUrl,
    channel: initialCapture.suggestedChannel,
    notes: "",
  });
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  if (search !== previousSearch) {
    setPreviousSearch(search);
    if (search) {
      const prefill = readShare(search);
      setCapture(prefill);
      setCaptureType(null);
      setCompany({
        companyName: prefill.companyName,
        sector: "",
        website: prefill.companyWebsite,
        linkedin: prefill.companyLinkedin,
        notes: "",
      });
      setLead({
        companyId: "",
        name: prefill.leadName,
        linkedin: prefill.linkedinUrl,
        xProfile: prefill.xProfileUrl,
        channel: prefill.suggestedChannel,
        notes: "",
      });
      setError("");
    }
  }

  useEffect(() => {
    if (search) {
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname,
      );
    }
  }, [search]);

  const handleCreateCompany = async (companyName: string): Promise<Company> => {
    const normalizedName = normalizeCompanyName(companyName);
    const existing = companies.find(
      (item) =>
        normalizeCompanyName(item.companyName).toLocaleLowerCase() ===
        normalizedName.toLocaleLowerCase(),
    );
    if (existing) return existing;

    return addCompany({
      companyName: normalizedName,
      sector: "",
      website: "",
      linkedin: "",
      notes: "",
    });
  };

  const handleCompanySubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const companyName = normalizeCompanyName(company.companyName);
    if (!companyName) {
      setError("Enter a company name before saving.");
      return;
    }

    setError("");
    setIsSaving(true);
    try {
      await addCompany({ ...company, companyName });
      toast.success("Company added");
      router.replace("/job-search/companies");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not save the company.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleLeadSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!lead.companyId) {
      setError("Select or add the company associated with this lead.");
      return;
    }
    if (!lead.name.trim()) {
      setError("Enter a lead name before saving.");
      return;
    }
    if (
      lead.linkedin.trim() &&
      !isProfileUrl(lead.linkedin, ["linkedin.com"])
    ) {
      setError("Enter a valid LinkedIn profile URL.");
      return;
    }
    if (
      lead.xProfile.trim() &&
      !isProfileUrl(lead.xProfile, ["x.com", "twitter.com"])
    ) {
      setError("Enter a valid X profile URL.");
      return;
    }
    if (!lead.linkedin.trim() && !lead.xProfile.trim()) {
      setError("Add a LinkedIn or X profile URL before saving.");
      return;
    }

    setError("");
    setIsSaving(true);
    try {
      const newLead: Omit<Lead, "id" | "createdAt"> = {
        companyId: Number(lead.companyId),
        name: lead.name.trim(),
        role: "",
        email: "",
        contactNumber: "",
        linkedin: lead.linkedin.trim(),
        xProfile: lead.xProfile.trim(),
        channel: lead.channel,
        status: DEFAULT_NEW_LEAD_STATUS,
        notes: lead.notes.trim(),
        isAlumni: false,
      };
      await addLead(newLead);
      toast.success("Lead added");
      router.replace("/job-search/leads");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not save the lead.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const isLoading = isLoadingCompanies || isLoadingLeads;

  return (
    <section className="mx-auto w-full max-w-xl">
      <header className="mb-6">
        <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
          Personal Hub · Job Search
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
          Quick capture
        </h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Review the shared information, make any changes, and save it to Job
          Search.
        </p>
      </header>

      {isLoading ? (
        <p className="rounded-xl border border-zinc-200 p-4 text-sm text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
          Preparing shared link…
        </p>
      ) : (
        <>
          {capture.sharedUrl ? (
            <a
              href={capture.sharedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mb-5 block break-all rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-sm text-blue-700 underline dark:border-zinc-800 dark:bg-zinc-900 dark:text-blue-300"
            >
              {capture.sharedUrl}
            </a>
          ) : (
            <p className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
              No link was detected in the shared content. You can still add a
              company or enter a profile link below.
            </p>
          )}

          <div className="mb-5 grid grid-cols-2 gap-3">
            {(["company", "lead"] as const).map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={captureType === type}
                onClick={() => {
                  setCaptureType(type);
                  setError("");
                }}
                className={`rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors ${
                  captureType === type
                    ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-50 dark:bg-zinc-50 dark:text-zinc-900"
                    : "border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                }`}
              >
                Add a {type}
              </button>
            ))}
          </div>

          {error ? (
            <p role="alert" className="mb-4 text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          ) : null}

          {captureType === "company" ? (
            <form
              onSubmit={(event) => void handleCompanySubmit(event)}
              className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5"
            >
              <h2 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                Review company
              </h2>
              <div className="space-y-4">
                <FormField label="Company name" required>
                  <TextInput
                    value={company.companyName}
                    onChange={(companyName) =>
                      setCompany((current) => ({ ...current, companyName }))
                    }
                    placeholder="Company name"
                    required
                  />
                </FormField>
                <FormField label="Sector">
                  <TextInput
                    value={company.sector}
                    onChange={(sector) =>
                      setCompany((current) => ({ ...current, sector }))
                    }
                    placeholder="Optional"
                  />
                </FormField>
                <FormField label="Website">
                  <TextInput
                    value={company.website}
                    onChange={(website) =>
                      setCompany((current) => ({ ...current, website }))
                    }
                    placeholder="https://example.com"
                    type="url"
                  />
                </FormField>
                <FormField label="LinkedIn page">
                  <TextInput
                    value={company.linkedin}
                    onChange={(linkedin) =>
                      setCompany((current) => ({ ...current, linkedin }))
                    }
                    placeholder="https://linkedin.com/company/..."
                    type="url"
                  />
                </FormField>
                <FormField label="Notes">
                  <TextArea
                    value={company.notes}
                    onChange={(notes) =>
                      setCompany((current) => ({ ...current, notes }))
                    }
                  />
                </FormField>
              </div>
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setCaptureType(null)}
                  disabled={isSaving}
                  className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 disabled:opacity-50 dark:border-zinc-600 dark:text-zinc-300"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900"
                >
                  {isSaving ? "Saving…" : "Confirm and add company"}
                </button>
              </div>
            </form>
          ) : null}

          {captureType === "lead" ? (
            <form
              onSubmit={(event) => void handleLeadSubmit(event)}
              className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5"
            >
              <h2 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                Review lead
              </h2>
              <div className="space-y-4">
                <FormField label="Name" required>
                  <TextInput
                    value={lead.name}
                    onChange={(name) => setLead((current) => ({ ...current, name }))}
                    placeholder="Lead name"
                    required
                  />
                </FormField>
                <FormField label="Company" required>
                  <CompanyCombobox
                    value={lead.companyId}
                    onChange={(companyId) =>
                      setLead((current) => ({ ...current, companyId }))
                    }
                    companies={companies}
                    onCreateCompany={handleCreateCompany}
                    placeholder="Search or add company..."
                  />
                </FormField>
                <FormField label="LinkedIn profile">
                  <TextInput
                    value={lead.linkedin}
                    onChange={(linkedin) =>
                      setLead((current) => ({ ...current, linkedin }))
                    }
                    placeholder="https://linkedin.com/in/..."
                    type="url"
                  />
                </FormField>
                <FormField label="X profile">
                  <TextInput
                    value={lead.xProfile}
                    onChange={(xProfile) =>
                      setLead((current) => ({ ...current, xProfile }))
                    }
                    placeholder="https://x.com/username"
                    type="url"
                  />
                </FormField>
                <FormField label="Outreach channel" required>
                  <select
                    value={lead.channel}
                    onChange={(event) => {
                      const channel = event.target.value;
                      if (isLeadChannel(channel)) {
                        setLead((current) => ({ ...current, channel }));
                      }
                    }}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-50"
                  >
                    {(["LinkedIn", "X", "Email", "Other"] as const).map(
                      (channel) => (
                        <option key={channel} value={channel}>
                          {channel}
                        </option>
                      ),
                    )}
                  </select>
                </FormField>
                <FormField label="Notes">
                  <TextArea
                    value={lead.notes}
                    onChange={(notes) =>
                      setLead((current) => ({ ...current, notes }))
                    }
                  />
                </FormField>
              </div>
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setCaptureType(null)}
                  disabled={isSaving}
                  className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 disabled:opacity-50 dark:border-zinc-600 dark:text-zinc-300"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900"
                >
                  {isSaving ? "Saving…" : "Confirm and add lead"}
                </button>
              </div>
            </form>
          ) : null}
        </>
      )}
    </section>
  );
}
