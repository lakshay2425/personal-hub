"use client";

import { useCallback, useRef, useState } from "react";
import toast from "react-hot-toast";

import { Modal } from "@/components/ui/Modal";
import { buildExportFilename, downloadJson } from "@/lib/export/downloadJson";
import { readJsonFile } from "@/lib/export/readJsonFile";
import {
  importJobSearchData,
  prepareJobSearchImport,
  StaleJobSearchImportPlanError,
  validateJobSearchBackup,
} from "../repositories/importRepository";
import type {
  ImportConflictChoice,
  ImportPreviewItem,
  JobSearchImportPlan,
} from "../repositories/importPreview";
import type {
  Achievement,
  Application,
  Company,
  LeadAction,
  LeadActionLead,
  Lead,
  LeadTalkingPoint,
  LeadTouchpoint,
  Template,
} from "../types";
import {
  JOB_SEARCH_LEAD_EXPORT_FIELDS,
  JOB_SEARCH_EXPORT_SECTIONS,
  type JobSearchLeadExportField,
  type JobSearchExportSection,
} from "../repositories/exportRepository";

type PreviewEntry =
  | ImportPreviewItem<Company>
  | ImportPreviewItem<Lead>
  | ImportPreviewItem<Application>
  | ImportPreviewItem<LeadTouchpoint>
  | ImportPreviewItem<Template>
  | ImportPreviewItem<Achievement>
  | ImportPreviewItem<LeadAction>
  | ImportPreviewItem<LeadActionLead>
  | ImportPreviewItem<LeadTalkingPoint>;

type PreviewFilter = "all" | "existing" | "new" | "conflict";

interface JobSearchDataBackupSectionProps {
  onExport: (
    selectedSections: readonly JobSearchExportSection[],
    selectedLeadFields: readonly JobSearchLeadExportField[],
  ) => Promise<unknown>;
  onImported?: () => void;
  filenamePrefix: string;
  description?: string;
}

const buttonClassName =
  "w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800";

function getPlanSections(plan: JobSearchImportPlan) {
  return [
    ["companies", "Companies", plan.companies],
    ["leads", "Leads", plan.leads],
    ["applications", "Applications", plan.applications],
    ["touchpoints", "Touchpoints", plan.touchpoints],
    ["templates", "Templates", plan.templates],
    ["achievements", "Achievements", plan.achievements],
    ["actions", "Shared tasks", plan.actions],
    ["actionLinks", "Task links to leads", plan.actionLinks],
    ["talkingPoints", "Talking points", plan.talkingPoints],
  ] as const;
}

function countClassification(
  items: PreviewEntry[],
  classification: PreviewEntry["classification"],
): number {
  return items.filter((item) => item.classification === classification).length;
}

export function JobSearchDataBackupSection({
  onExport,
  onImported,
  filenamePrefix,
  description = "Export or add Job Search data from a backup. Existing records and local settings are preserved.",
}: JobSearchDataBackupSectionProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [plan, setPlan] = useState<JobSearchImportPlan | null>(null);
  const [decisions, setDecisions] = useState<
    Record<string, ImportConflictChoice>
  >({});
  const [previewFilter, setPreviewFilter] = useState<PreviewFilter>("all");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [selectedExportSections, setSelectedExportSections] = useState<
    JobSearchExportSection[]
  >([...JOB_SEARCH_EXPORT_SECTIONS.map(({ key }) => key)]);
  const [selectedLeadFields, setSelectedLeadFields] = useState<
    JobSearchLeadExportField[]
  >([...JOB_SEARCH_LEAD_EXPORT_FIELDS.map(({ key }) => key)]);
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    if (selectedExportSections.length === 0) return;
    setIsExporting(true);
    try {
      const data = await onExport(selectedExportSections, selectedLeadFields);
      downloadJson(data, buildExportFilename(filenamePrefix));
      setIsExportOpen(false);
      toast.success("Selected data exported");
    } catch {
      toast.error("Failed to export data");
    } finally {
      setIsExporting(false);
    }
  };

  const closePreview = useCallback(() => {
    if (isImporting) return;
    setPlan(null);
    setDecisions({});
    if (inputRef.current) inputRef.current.value = "";
  }, [isImporting]);

  const analyzePayload = async (data: unknown) => {
    const validated = validateJobSearchBackup(data);
    const preview = await prepareJobSearchImport(validated);
    setPlan(preview);
    setDecisions({});
    const hasConflicts = getPlanSections(preview).some(([, , items]) =>
      items.some((item) => item.classification === "conflict"),
    );
    setPreviewFilter(hasConflicts ? "conflict" : "all");
  };

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsAnalyzing(true);
    try {
      const parsed = await readJsonFile(file);
      await analyzePayload(parsed);
    } catch (error) {
      toast.error(
        error instanceof Error && error.message !== "Invalid backup file"
          ? `Could not analyze backup: ${error.message}`
          : "Invalid backup file",
      );
    } finally {
      setIsAnalyzing(false);
      event.target.value = "";
    }
  };

  const handleImport = async () => {
    if (!plan) return;

    setIsImporting(true);
    try {
      await importJobSearchData(plan, decisions);
      toast.success("Job Search data imported");
      setPlan(null);
      setDecisions({});
      onImported?.();
    } catch (error) {
      if (error instanceof StaleJobSearchImportPlanError) {
        try {
          const refreshedPlan = await prepareJobSearchImport(plan.payload);
          setPlan(refreshedPlan);
          setDecisions({});
          toast.error("Data changed. Review the refreshed import preview.");
        } catch (refreshError) {
          toast.error(
            refreshError instanceof Error
              ? `Could not refresh preview: ${refreshError.message}`
              : "Could not refresh the import preview",
          );
        }
      } else {
        toast.error(
          error instanceof Error
            ? `Import failed: ${error.message}`
            : "Import failed",
        );
      }
    } finally {
      setIsImporting(false);
    }
  };

  const conflicts = plan
    ? getPlanSections(plan).flatMap(([, , items]) =>
        items.filter((item) => item.classification === "conflict"),
      )
    : [];
  const unresolvedConflictCount = conflicts.filter(
    (item) => !decisions[item.key],
  ).length;
  const newRecordCount = plan
    ? getPlanSections(plan).reduce(
        (total, [, , items]) =>
          total + countClassification(items, "new"),
        0,
      )
    : 0;
  const totalExistingCount = plan
    ? getPlanSections(plan).reduce(
        (total, [, , items]) =>
          total + countClassification(items, "existing"),
        0,
      )
    : 0;
  const selectedUpdateCount = conflicts.filter(
    (item) => decisions[item.key] === "use-imported",
  ).length;
  const changesToApply = newRecordCount + selectedUpdateCount;
  const canImport =
    plan !== null &&
    unresolvedConflictCount === 0 &&
    changesToApply > 0;

  return (
    <>
      <div className="mt-6 max-w-xl rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="border-b border-zinc-200 p-4 sm:p-6 dark:border-zinc-800">
          <h2 className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
            Job search data
          </h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {description}
          </p>
        </div>
        <div className="flex flex-col gap-2 p-4 sm:flex-row sm:p-6">
          <button
            type="button"
            onClick={() => setIsExportOpen(true)}
            className={buttonClassName}
          >
            Export
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={isAnalyzing || isImporting}
            className={buttonClassName}
          >
            {isAnalyzing ? "Analyzing backup..." : "Import"}
          </button>
        </div>
      </div>

      <Modal
        isOpen={isExportOpen}
        onClose={() => !isExporting && setIsExportOpen(false)}
        title="Choose data to export"
        size="md"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Select the Job Search data to include in the JSON file.
            </p>
            <button
              type="button"
              className="shrink-0 text-sm font-medium text-zinc-700 underline dark:text-zinc-300"
              onClick={() =>
                setSelectedExportSections((current) =>
                  current.length === JOB_SEARCH_EXPORT_SECTIONS.length
                    ? []
                    : JOB_SEARCH_EXPORT_SECTIONS.map(({ key }) => key),
                )
              }
            >
              {selectedExportSections.length === JOB_SEARCH_EXPORT_SECTIONS.length
                ? "Clear all"
                : "Select all"}
            </button>
          </div>
          <div className="grid gap-1 sm:grid-cols-2">
            {JOB_SEARCH_EXPORT_SECTIONS.map(({ key, label }) => (
              <label
                key={key}
                className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <input
                  type="checkbox"
                  checked={selectedExportSections.includes(key)}
                  onChange={(event) =>
                    setSelectedExportSections((current) =>
                      event.target.checked
                        ? [...current, key]
                        : current.filter((section) => section !== key),
                    )
                  }
                  className="h-4 w-4 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-600"
                />
                {label}
              </label>
            ))}
          </div>
          {selectedExportSections.includes("leads") && (
            <section className="space-y-2 border-t border-zinc-200 pt-4 dark:border-zinc-700">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                    Lead fields
                  </h3>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    Lead names and associated company names are included to
                    keep records linkable on import.
                  </p>
                </div>
                <button
                  type="button"
                  className="shrink-0 text-sm font-medium text-zinc-700 underline dark:text-zinc-300"
                  onClick={() =>
                    setSelectedLeadFields((current) =>
                      current.length === JOB_SEARCH_LEAD_EXPORT_FIELDS.length
                        ? []
                        : JOB_SEARCH_LEAD_EXPORT_FIELDS.map(({ key }) => key),
                    )
                  }
                >
                  {selectedLeadFields.length === JOB_SEARCH_LEAD_EXPORT_FIELDS.length
                    ? "Clear fields"
                    : "Select all fields"}
                </button>
              </div>
              <div className="grid max-h-52 gap-1 overflow-y-auto sm:grid-cols-2">
                {JOB_SEARCH_LEAD_EXPORT_FIELDS.map(({ key, label }) => (
                  <label
                    key={key}
                    className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <input
                      type="checkbox"
                      checked={selectedLeadFields.includes(key)}
                      onChange={(event) =>
                        setSelectedLeadFields((current) =>
                          event.target.checked
                            ? [...current, key]
                            : current.filter((field) => field !== key),
                        )
                      }
                      className="h-4 w-4 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-600"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </section>
          )}
          {selectedExportSections.length === 0 && (
            <p className="text-sm text-amber-700 dark:text-amber-400">
              Select at least one data group to export.
            </p>
          )}
          <div className="flex justify-end gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-700">
            <button
              type="button"
              onClick={() => setIsExportOpen(false)}
              disabled={isExporting}
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleExport}
              disabled={selectedExportSections.length === 0 || isExporting}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
            >
              {isExporting ? "Exporting…" : "Export selected"}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={plan !== null}
        onClose={closePreview}
        title="Review Job Search import"
        size="lg"
      >
        {plan && (
          <div className="space-y-4">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Review what will be added and resolve every conflict. Nothing is
              written until you confirm.
            </p>
            <div className="grid grid-cols-3 gap-2 text-center text-xs sm:text-sm">
              <SummaryCount label="Already exists" count={totalExistingCount} />
              <SummaryCount label="New" count={newRecordCount} />
              <SummaryCount label="Conflicts" count={conflicts.length} />
            </div>

            <div
              aria-label="Filter import preview"
              className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            >
              {([
                ["conflict", "Conflicts", conflicts.length],
                ["new", "New", newRecordCount],
                ["existing", "Already exists", totalExistingCount],
                ["all", "All records", undefined],
              ] as const).map(([filter, label, count]) => (
                <button
                  key={filter}
                  type="button"
                  aria-pressed={previewFilter === filter}
                  onClick={() => setPreviewFilter(filter)}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium ${
                    previewFilter === filter
                      ? "border-zinc-900 bg-zinc-100 text-zinc-900 dark:border-zinc-100 dark:bg-zinc-800 dark:text-zinc-50"
                      : "border-zinc-200 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                  }`}
                >
                  {label}{count === undefined ? "" : ` (${count})`}
                </button>
              ))}
            </div>

            <div className="max-h-[52dvh] space-y-3 overflow-y-auto pr-1">
              {getPlanSections(plan).map(([sectionKey, title, items]) => {
                const visibleItems = items.filter(
                  (item) => previewFilter === "all" || item.classification === previewFilter,
                );
                if (visibleItems.length === 0) return null;
                return (
                <section
                  key={sectionKey}
                  className="rounded-lg border border-zinc-200 dark:border-zinc-700"
                >
                  <h3 className="sticky top-0 rounded-t-lg bg-zinc-50 px-3 py-2 text-sm font-semibold text-zinc-900 dark:bg-zinc-800 dark:text-zinc-50">
                    {title}
                    <span className="ml-2 font-normal text-zinc-500 dark:text-zinc-400">
                      {countClassification(visibleItems, "existing")} existing ·{" "}
                      {countClassification(visibleItems, "new")} new ·{" "}
                      {countClassification(visibleItems, "conflict")} conflicts
                    </span>
                  </h3>
                  <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                      {visibleItems.map((item) => (
                        <PreviewItem
                          key={item.key}
                          item={item}
                          choice={decisions[item.key]}
                          onChoice={(choice) =>
                            setDecisions((current) => ({
                              ...current,
                              [item.key]: choice,
                            }))
                          }
                        />
                      ))}
                  </ul>
                </section>
                );
              })}
              {previewFilter === "conflict" && conflicts.length === 0 && (
                <p className="rounded-lg border border-zinc-200 px-3 py-4 text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
                  No conflicts to resolve. You can review the new records or apply the import.
                </p>
              )}
            </div>

            {conflicts.length > 0 && unresolvedConflictCount > 0 && (
              <p className="text-sm text-amber-700 dark:text-amber-400">
                Choose how to handle each conflict to continue.
              </p>
            )}

            <div className="flex flex-col-reverse gap-2 border-t border-zinc-200 pt-4 sm:flex-row sm:justify-end dark:border-zinc-700">
              <button
                type="button"
                onClick={closePreview}
                disabled={isImporting}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleImport}
                disabled={!canImport || isImporting}
                className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
              >
                {isImporting
                  ? "Importing..."
                  : canImport
                    ? `Apply ${changesToApply} change${changesToApply === 1 ? "" : "s"}`
                    : unresolvedConflictCount > 0
                      ? "Resolve conflicts first"
                      : "No changes to apply"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

function SummaryCount({ label, count }: { label: string; count: number }) {
  return (
    <div className="rounded-lg bg-zinc-100 px-2 py-2 dark:bg-zinc-800">
      <div className="font-semibold text-zinc-900 dark:text-zinc-50">{count}</div>
      <div className="text-zinc-500 dark:text-zinc-400">{label}</div>
    </div>
  );
}

function PreviewItem({
  item,
  choice,
  onChoice,
}: {
  item: PreviewEntry;
  choice?: ImportConflictChoice;
  onChoice: (choice: ImportConflictChoice) => void;
}) {
  const isDuplicateInFile =
    item.classification === "existing" && item.existingId === undefined;
  const classificationLabel =
    item.classification === "existing"
      ? isDuplicateInFile
        ? "Duplicate in file"
        : "Already exists"
      : item.classification === "new"
        ? "New — will add"
        : "Conflict";
  const statusColor =
    item.classification === "conflict"
      ? "text-amber-700 dark:text-amber-400"
      : item.classification === "new"
        ? "text-emerald-700 dark:text-emerald-400"
        : "text-zinc-500 dark:text-zinc-400";
  const isTouchpoint = item.key.startsWith("touchpoints:");
  const isLeadRelated =
    isTouchpoint ||
    item.key.startsWith("actionLinks:") ||
    item.key.startsWith("talkingPoints:");

  return (
    <li className="px-3 py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="break-words text-sm font-medium text-zinc-900 dark:text-zinc-50">
            {item.summary}
          </p>
          {item.relationship && (
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {isLeadRelated
                ? "Lead/company: "
                : "Company/type: "}
              {item.relationship}
            </p>
          )}
        </div>
        <span className={`shrink-0 text-xs font-medium ${statusColor}`}>
          {classificationLabel}
        </span>
      </div>

      {item.classification === "conflict" && (
        <div className="mt-2 space-y-2">
          <ul className="space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
            {item.differences.map((difference) => (
              <li key={difference.field} className="break-words">
                <span className="font-medium">{difference.field}</span>: local “
                {difference.existing}” → imported “{difference.imported}”
              </li>
            ))}
          </ul>
          <div className="space-y-1 text-sm">
            <label className="flex cursor-pointer items-start gap-2">
              <input
                type="radio"
                name={item.key}
                checked={choice === "keep-local"}
                onChange={() => onChoice("keep-local")}
                className="mt-1"
              />
              <span>
                Keep existing
                {isTouchpoint ? " touchpoint; skip incoming event" : " record"}
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-2">
              <input
                type="radio"
                name={item.key}
                checked={choice === "use-imported"}
                onChange={() => onChoice("use-imported")}
                className="mt-1"
              />
              <span>
                {isTouchpoint
                  ? "Update existing touchpoint to imported values"
                  : "Update existing record with imported values"}
              </span>
            </label>
          </div>
        </div>
      )}
    </li>
  );
}
