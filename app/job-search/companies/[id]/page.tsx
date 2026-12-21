"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ApplicationCard } from "@/features/job-search/components/ApplicationCard";
import { EmptyState } from "@/features/job-search/components/EmptyState";
import { CompanyFormModal } from "@/features/job-search/components/forms/CompanyFormModal";
import { normalizeProfileUrl } from "@/features/job-search/lib/leadProfileUtils";
import { LoadingState } from "@/features/job-search/components/LoadingState";
import {
  MobileCardHeader,
  MobileCardMeta,
  MobileCardMetaRow,
  MobileList,
  MobileListItem,
} from "@/features/job-search/components/MobileListCard";
import { useCompany, useCompanies } from "@/features/job-search/hooks/useCompanies";
import { useJobSearchPreferences } from "@/features/job-search/hooks/useJobSearchPreferences";
import type { Company } from "@/features/job-search/types";

type Tab = "leads" | "applications";

export default function CompanyDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params.id);
  const { company, leads, applications, touchpointsByLeadId, isLoading } =
    useCompany(id);
  const { editCompany, removeCompany } = useCompanies();
  const { showApplications } = useJobSearchPreferences();

  const [activeTab, setActiveTab] = useState<Tab>("leads");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const visibleTab =
    !showApplications && activeTab === "applications" ? "leads" : activeTab;

  const handleSubmit = async (
    data: Omit<Company, "id" | "createdAt" | "updatedAt">,
  ) => {
    try {
      await editCompany(id, data);
      toast.success("Company updated");
    } catch {
      toast.error("Failed to update company");
      throw new Error("update failed");
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await removeCompany(id);
      toast.success("Company deleted");
      router.push("/job-search/companies");
    } catch {
      toast.error("Failed to delete company");
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) return <LoadingState message="Loading company..." />;

  if (!company) {
    return (
      <EmptyState
        title="Company not found"
        description="This company may have been deleted."
        action={
          <Link
            href="/job-search/companies"
            className="text-sm font-medium text-zinc-900 hover:underline dark:text-zinc-50"
          >
            Back to Companies
          </Link>
        }
      />
    );
  }

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "leads", label: "Leads", count: leads.length },
    ...(showApplications
      ? [
          {
            key: "applications" as const,
            label: "Applications",
            count: applications.length,
          },
        ]
      : []),
  ];

  return (
    <div>
      <Link
        href="/job-search/companies"
        className="mb-4 inline-block text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300"
      >
        ← Back to Companies
      </Link>

      <div className="mb-8 rounded-xl border border-zinc-200 bg-white p-4 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-balance text-zinc-900 sm:text-2xl dark:text-zinc-50">
              {company.companyName}
            </h1>
            {company.sector && (
              <p className="mt-1 text-sm text-zinc-500">{company.sector}</p>
            )}
            {company.website && (
              <a
                href={normalizeProfileUrl(company.website)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block break-all text-sm text-blue-600 hover:underline dark:text-blue-400"
              >
                {company.website}
              </a>
            )}
            {company.linkedin && (
              <a
                href={normalizeProfileUrl(company.linkedin)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block break-all text-sm text-blue-600 hover:underline dark:text-blue-400"
              >
                Visit LinkedIn
              </a>
            )}
            {company.notes && (
              <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
                {company.notes}
              </p>
            )}
            {company.contextPoints?.length ? (
              <section className="mt-4 rounded-lg bg-zinc-50 p-3 dark:bg-zinc-800/70">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                  Company context
                </h2>
                <ul className="mt-2 space-y-3">
                  {[...company.contextPoints]
                    .sort((a, b) => b.createdAt - a.createdAt)
                    .map((point, index) => (
                      <li key={`${point.createdAt}-${index}`}>
                        <p className="whitespace-pre-wrap text-sm text-zinc-800 dark:text-zinc-200">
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
              </section>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => setIsFormOpen(true)}
            className="w-full shrink-0 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium sm:w-auto dark:border-zinc-600 dark:text-zinc-300"
          >
            Edit
          </button>
        </div>
      </div>

      <div className="mb-6 flex gap-1 overflow-x-auto border-b border-zinc-200 dark:border-zinc-800">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`shrink-0 px-4 py-2 text-sm font-medium transition-colors ${
              visibleTab === tab.key
                ? "border-b-2 border-zinc-900 text-zinc-900 dark:border-zinc-50 dark:text-zinc-50"
                : "text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
            }`}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      {visibleTab === "leads" && (
        <>
          {leads.length === 0 ? (
            <EmptyState
              title="No leads"
              description="Add leads for this company."
            />
          ) : (
            <>
              <MobileList>
                {leads.map((lead) => {
                  const touchpoints = lead.id
                    ? (touchpointsByLeadId.get(lead.id) ?? [])
                    : [];
                  return (
                    <MobileListItem key={lead.id}>
                      <MobileCardHeader
                        title={lead.name}
                        subtitle={lead.role || undefined}
                      />
                      <MobileCardMeta>
                        <MobileCardMetaRow
                          label="Touchpoints"
                          value={String(touchpoints.length)}
                        />
                        <MobileCardMetaRow
                          label="View"
                          value={
                            <Link
                              href="/job-search/leads"
                              className="font-medium text-zinc-900 hover:underline dark:text-zinc-50"
                            >
                              Open in Leads
                            </Link>
                          }
                        />
                      </MobileCardMeta>
                    </MobileListItem>
                  );
                })}
              </MobileList>
              <div className="hidden overflow-x-auto rounded-xl border border-zinc-200 lg:block dark:border-zinc-800">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/50">
                    <tr>
                      <th className="px-4 py-3 font-medium text-zinc-600 dark:text-zinc-400">Name</th>
                      <th className="px-4 py-3 font-medium text-zinc-600 dark:text-zinc-400">Role</th>
                      <th className="px-4 py-3 font-medium text-zinc-600 dark:text-zinc-400">Touchpoints</th>
                      <th className="px-4 py-3 font-medium text-zinc-600 dark:text-zinc-400">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {leads.map((lead) => {
                      const touchpoints = lead.id
                        ? (touchpointsByLeadId.get(lead.id) ?? [])
                        : [];
                      return (
                        <tr key={lead.id}>
                          <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-50">{lead.name}</td>
                          <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">{lead.role || "—"}</td>
                          <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">{touchpoints.length}</td>
                          <td className="px-4 py-3">
                            <Link
                              href="/job-search/leads"
                              className="text-sm font-medium text-zinc-900 hover:underline dark:text-zinc-50"
                            >
                              Open
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}

      {visibleTab === "applications" && (
        <>
          {applications.length === 0 ? (
            <EmptyState title="No applications" description="No applications for this company yet." />
          ) : (
            <div className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {applications.map((application) => (
                <ApplicationCard
                  key={application.id}
                  application={application}
                />
              ))}
            </div>
          )}
        </>
      )}

      <div className="mt-10 border-t border-zinc-200 pt-6 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => setShowDeleteConfirm(true)}
          className="w-full rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 sm:w-auto"
        >
          Delete Company
        </button>
      </div>

      <CompanyFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSubmit={handleSubmit}
        company={company}
      />

      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDelete}
        isLoading={isDeleting}
        title="Delete Company"
        message="This will permanently delete the company and all associated leads, touchpoints, and applications."
      />
    </div>
  );
}
