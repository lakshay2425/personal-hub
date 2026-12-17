import { getDB } from "../db";

export async function exportJobSearchData() {
  const db = getDB();
  const [
    companies,
    leads,
    applications,
    leadTouchpoints,
    templates,
    achievements,
    listSettings,
    weeklyTargetSettings,
  ] = await Promise.all([
    db.companies.toArray(),
    db.leads.toArray(),
    db.applications.toArray(),
    db.leadTouchpoints.toArray(),
    db.templates.toArray(),
    db.achievements.toArray(),
    db.listSettings.toArray(),
    db.weeklyTargetSettings.toArray(),
  ]);

  return {
    version: 8,
    exportedAt: new Date().toISOString(),
    companies,
    leads: leads.map((lead) => ({
      ...lead,
      isAlumni: lead.isAlumni === true,
    })),
    applications,
    leadTouchpoints,
    templates,
    achievements,
    listSettings,
    weeklyTargetSettings,
  };
}
