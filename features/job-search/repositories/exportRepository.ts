import { getDB } from "../db";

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

export async function exportJobSearchData(
  selectedSections: readonly JobSearchExportSection[] = JOB_SEARCH_EXPORT_SECTIONS.map(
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
    selected.has("companies") ? db.companies.toArray() : [],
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
  };
  if (selected.has("companies")) backup.companies = companies;
  if (selected.has("leads")) {
    backup.leads = leads.map((lead) => ({
      ...lead,
      isAlumni: lead.isAlumni === true,
    }));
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
