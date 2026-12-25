import { getDB } from "../db";
import type { Lead } from "../types";

export const JOB_SEARCH_EXPORT_SECTIONS = [
  { key: "companies", label: "Companies" },
  { key: "leads", label: "Leads" },
  { key: "applications", label: "Applications" },
  { key: "leadTouchpoints", label: "Touchpoints" },
  { key: "templates", label: "Templates" },
  { key: "achievements", label: "Achievements" },
  { key: "leadActions", label: "Shared tasks" },
  { key: "leadActionLeads", label: "Task links to leads" },
  { key: "leadTalkingPoints", label: "Talking points" },
  { key: "settings", label: "Settings" },
] as const;

export type JobSearchExportSection =
  (typeof JOB_SEARCH_EXPORT_SECTIONS)[number]["key"];

export const JOB_SEARCH_LEAD_EXPORT_FIELDS = [
  { key: "role", label: "Role" },
  { key: "email", label: "Email" },
  { key: "contactNumber", label: "Contact number" },
  { key: "linkedin", label: "LinkedIn profile" },
  { key: "xProfile", label: "X profile" },
  { key: "channel", label: "Outreach channel" },
  { key: "status", label: "Status" },
  { key: "notes", label: "Notes" },
  { key: "isAlumni", label: "Alumni status" },
  { key: "snoozedUntil", label: "Snooze date" },
  { key: "snoozeReason", label: "Snooze reason" },
  { key: "nextFollowUpDate", label: "Next follow-up date" },
  { key: "followUpDelayDays", label: "Follow-up delay" },
  { key: "scheduledFirstFollowUpDate", label: "Scheduled follow-up date" },
  {
    key: "scheduledFirstFollowUpTouchpointId",
    label: "Scheduled follow-up touchpoint ID",
  },
  { key: "createdAt", label: "Created date" },
] as const satisfies readonly { key: keyof Lead; label: string }[];

export type JobSearchLeadExportField =
  (typeof JOB_SEARCH_LEAD_EXPORT_FIELDS)[number]["key"];

export async function exportJobSearchData(
  selectedSections: readonly JobSearchExportSection[] = JOB_SEARCH_EXPORT_SECTIONS.map(
    ({ key }) => key,
  ),
  selectedLeadFields: readonly JobSearchLeadExportField[] = JOB_SEARCH_LEAD_EXPORT_FIELDS.map(
    ({ key }) => key,
  ),
) {
  const db = getDB();
  const selected = new Set(selectedSections);
  const [
    companies,
    leads,
    applications,
    leadTouchpoints,
    templates,
    achievements,
    leadActions,
    leadActionLeads,
    leadTalkingPoints,
    listSettings,
    weeklyTargetSettings,
  ] = await Promise.all([
    selected.has("companies") || selected.has("leads")
      ? db.companies.toArray()
      : [],
    selected.has("leads") ? db.leads.toArray() : [],
    selected.has("applications") ? db.applications.toArray() : [],
    selected.has("leadTouchpoints") ? db.leadTouchpoints.toArray() : [],
    selected.has("templates") ? db.templates.toArray() : [],
    selected.has("achievements") ? db.achievements.toArray() : [],
    selected.has("leadActions") ? db.leadActions.toArray() : [],
    selected.has("leadActionLeads") ? db.leadActionLeads.toArray() : [],
    selected.has("leadTalkingPoints") ? db.leadTalkingPoints.toArray() : [],
    selected.has("settings") ? db.listSettings.toArray() : [],
    selected.has("settings") ? db.weeklyTargetSettings.toArray() : [],
  ]);

  const backup: Record<string, unknown> = {
    version: 10,
    exportedAt: new Date().toISOString(),
    companies: [],
    leads: [],
    applications: [],
  };
  if (selected.has("companies")) {
    backup.companies = companies;
  } else if (selected.has("leads")) {
    const relatedCompanyIds = new Set(leads.map((lead) => lead.companyId));
    backup.companies = companies
      .filter(
        (company) =>
          company.id !== undefined && relatedCompanyIds.has(company.id),
      )
      .map((company) => ({
        id: company.id,
        companyName: company.companyName,
        sector: "",
        website: "",
        linkedin: "",
        notes: "",
        contextPoints: [],
        createdAt: company.createdAt,
        updatedAt: company.updatedAt,
      }));
  }
  if (selected.has("leads")) {
    const fields = new Set(selectedLeadFields);
    backup.leads = leads.map((lead) => {
      const exportedLead: Record<string, unknown> = {
        id: lead.id,
        companyId: lead.companyId,
        name: lead.name,
      };
      for (const field of fields) {
        if (field === "isAlumni") {
          exportedLead.isAlumni = lead.isAlumni === true;
        } else {
          exportedLead[field] = lead[field];
        }
      }
      return exportedLead;
    });
  }
  if (selected.has("applications")) backup.applications = applications;
  if (selected.has("leadTouchpoints")) backup.leadTouchpoints = leadTouchpoints;
  if (selected.has("templates")) backup.templates = templates;
  if (selected.has("achievements")) backup.achievements = achievements;
  if (selected.has("leadActions")) backup.leadActions = leadActions;
  if (selected.has("leadActionLeads")) {
    backup.leadActionLeads = leadActionLeads;
  }
  if (selected.has("leadTalkingPoints")) {
    backup.leadTalkingPoints = leadTalkingPoints;
  }
  if (selected.has("settings")) {
    backup.listSettings = listSettings;
    backup.weeklyTargetSettings = weeklyTargetSettings;
  }
  return backup;
}
