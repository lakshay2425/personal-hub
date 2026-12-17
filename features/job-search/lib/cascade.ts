import { getDB } from "../db";
import {
  deleteActivityLogsForEntities,
  deleteActivityLogsForEntity,
  logActivity,
} from "./activityLog";
import type { Application, Lead } from "../types";

export async function deleteCompanyCascade(companyId: number): Promise<void> {
  const database = getDB();

  await database.transaction(
    "rw",
    [
      database.companies,
      database.leads,
      database.applications,
      database.leadTouchpoints,
      database.leadActions,
      database.leadActionLeads,
      database.leadTalkingPoints,
      database.activityLogs,
    ],
    async () => {
      const leads = await database.leads
        .where("companyId")
        .equals(companyId)
        .toArray();
      const applications = await database.applications
        .where("companyId")
        .equals(companyId)
        .toArray();

      const leadIds = leads.map((lead: Lead) => lead.id!).filter(Boolean);
      const applicationIds = applications
        .map((app: Application) => app.id!)
        .filter(Boolean);

      if (leadIds.length > 0) {
        const actionLinks = await database.leadActionLeads
          .where("leadId")
          .anyOf(leadIds)
          .toArray();
        const actionIds = [...new Set(actionLinks.map((link) => link.actionId))];
        await database.leadTouchpoints
          .where("leadId")
          .anyOf(leadIds)
          .delete();
        await database.leadTalkingPoints
          .where("leadId")
          .anyOf(leadIds)
          .delete();
        await database.leadActionLeads
          .where("leadId")
          .anyOf(leadIds)
          .delete();
        for (const actionId of actionIds) {
          const remaining = await database.leadActionLeads
            .where("actionId")
            .equals(actionId)
            .count();
          if (remaining === 0) await database.leadActions.delete(actionId);
        }
      }

      await database.leads.where("companyId").equals(companyId).delete();
      await database.applications
        .where("companyId")
        .equals(companyId)
        .delete();

      await deleteActivityLogsForEntity("company", companyId);
      await deleteActivityLogsForEntities("lead", leadIds);
      await deleteActivityLogsForEntities("application", applicationIds);

      await database.companies.delete(companyId);
      await logActivity("company", companyId, "Company Deleted");
    },
  );
}

export async function deleteLeadWithLogs(leadId: number): Promise<void> {
  const database = getDB();
  await database.transaction(
    "rw",
    [
      database.leads,
      database.leadTouchpoints,
      database.leadActions,
      database.leadActionLeads,
      database.leadTalkingPoints,
      database.activityLogs,
    ],
    async () => {
      const links = await database.leadActionLeads
        .where("leadId")
        .equals(leadId)
        .toArray();
      const actionIds = [...new Set(links.map((link) => link.actionId))];
      await database.leadTouchpoints.where("leadId").equals(leadId).delete();
      await database.leadTalkingPoints.where("leadId").equals(leadId).delete();
      await database.leadActionLeads.where("leadId").equals(leadId).delete();
      for (const actionId of actionIds) {
        const remaining = await database.leadActionLeads
          .where("actionId")
          .equals(actionId)
          .count();
        if (remaining === 0) await database.leadActions.delete(actionId);
      }
      await deleteActivityLogsForEntity("lead", leadId);
      await database.leads.delete(leadId);
      await logActivity("lead", leadId, "Lead Deleted");
    },
  );
}

export async function deleteLeadsWithLogs(leadIds: number[]): Promise<void> {
  const uniqueLeadIds = [...new Set(leadIds)];
  if (uniqueLeadIds.length === 0) return;

  const database = getDB();
  await database.transaction(
    "rw",
    [
      database.leads,
      database.leadTouchpoints,
      database.leadActions,
      database.leadActionLeads,
      database.leadTalkingPoints,
      database.activityLogs,
    ],
    async () => {
      const links = await database.leadActionLeads
        .where("leadId")
        .anyOf(uniqueLeadIds)
        .toArray();
      const actionIds = [...new Set(links.map((link) => link.actionId))];
      await database.leadTouchpoints
        .where("leadId")
        .anyOf(uniqueLeadIds)
        .delete();
      await database.leadTalkingPoints
        .where("leadId")
        .anyOf(uniqueLeadIds)
        .delete();
      await database.leadActionLeads
        .where("leadId")
        .anyOf(uniqueLeadIds)
        .delete();
      for (const actionId of actionIds) {
        const remaining = await database.leadActionLeads
          .where("actionId")
          .equals(actionId)
          .count();
        if (remaining === 0) await database.leadActions.delete(actionId);
      }
      await deleteActivityLogsForEntities("lead", uniqueLeadIds);
      await database.leads.bulkDelete(uniqueLeadIds);

      for (const leadId of uniqueLeadIds) {
        await logActivity("lead", leadId, "Lead Deleted");
      }
    },
  );
}

export async function deleteApplicationWithLogs(
  applicationId: number,
): Promise<void> {
  const database = getDB();
  await database.transaction(
    "rw",
    [database.applications, database.activityLogs],
    async () => {
      await deleteActivityLogsForEntity("application", applicationId);
      await database.applications.delete(applicationId);
      await logActivity("application", applicationId, "Application Deleted");
    },
  );
}

export async function deleteTemplateWithLogs(
  templateId: number,
): Promise<void> {
  const database = getDB();
  await database.transaction(
    "rw",
    [database.templates, database.activityLogs],
    async () => {
      await deleteActivityLogsForEntity("template", templateId);
      await database.templates.delete(templateId);
      await logActivity("template", templateId, "Template Deleted");
    },
  );
}

export async function deleteAchievementWithLogs(
  achievementId: number,
): Promise<void> {
  const database = getDB();
  await database.transaction(
    "rw",
    [database.achievements, database.activityLogs],
    async () => {
      await deleteActivityLogsForEntity("achievement", achievementId);
      await database.achievements.delete(achievementId);
      await logActivity("achievement", achievementId, "Achievement Deleted");
    },
  );
}
