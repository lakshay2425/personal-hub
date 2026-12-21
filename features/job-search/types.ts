export type LeadStatus = string;

export type LeadChannel = "Email" | "LinkedIn" | "X" | "Other";

export type TouchpointStatus = string;

export type TouchpointResponseStatus = string;

export type TouchpointType = string;

export type LeadActionStatus =
  | "open"
  | "inProgress"
  | "done"
  | "cancelled";

export type ProductOutreachChannel = "Instagram" | "LinkedIn" | "X" | "Email";

export type ApplicationStatus =
  | "Applied"
  | "Interview"
  | "Rejected"
  | "Offer"
  | "Joined";

export type TemplateType =
  | "Cold Email"
  | "LinkedIn Message"
  | "X DM"
  | "Follow-up";

export type EntityType =
  | "company"
  | "lead"
  | "application"
  | "coldEmail"
  | "template"
  | "achievement";

export interface Company {
  id?: number;
  companyName: string;
  sector: string;
  website: string;
  linkedin: string;
  notes: string;
  contextPoints?: CompanyContextPoint[];
  createdAt: number;
  updatedAt: number;
}

export interface CompanyContextPoint {
  text: string;
  createdAt: number;
}
export type WeeklyTargetCategory =
  | "applications"
  | "emails"
  | "linkedinMessages"
  | "linkedinConnections";

export interface WeeklyTarget {
  enabled: boolean;
  target: number;
}

export interface WeeklyTargetSettings {
  id: 1;
  combinedEnabled: boolean;
  combinedTarget: number;
  combinedCategories: WeeklyTargetCategory[];
  categoryTargets: Record<WeeklyTargetCategory, WeeklyTarget>;
}

export interface Lead {
  id?: number;
  companyId: number;
  name: string;
  role: string;
  email: string;
  contactNumber?: string;
  linkedin: string;
  xProfile: string;
  channel: LeadChannel;
  status: LeadStatus;
  notes: string;
  isAlumni: boolean;
  snoozedUntil?: string;
  snoozeReason?: string;
  nextFollowUpDate?: string;
  followUpDelayDays?: number;
  scheduledFirstFollowUpDate?: string;
  scheduledFirstFollowUpTouchpointId?: number;
  createdAt: number;
}

export interface SnoozePreset {
  label: string;
  days: number;
  isDefault: boolean;
}

export interface LeadTouchpoint {
  id?: number;
  leadId: number;
  channel: LeadChannel;
  type: TouchpointType;
  purpose?: string;
  status: TouchpointStatus;
  responseStatus: TouchpointResponseStatus;
  templateId: number | null;
  context: string;
  occurredAt: number;
  createdAt: number;
}

export interface LeadTalkingPoint {
  id?: number;
  leadId: number;
  text: string;
  createdAt: number;
  updatedAt: number;
}

export interface LeadAction {
  id?: number;
  title: string;
  details: string;
  createdAt: number;
  updatedAt: number;
}

export interface LeadActionLead {
  id?: number;
  actionId: number;
  leadId: number;
  sourceTouchpointId: number | null;
  status: LeadActionStatus;
  dueDate: string;
  createdAt: number;
  updatedAt: number;
  completedAt: number | null;
}

export interface LeadActionWithLead extends LeadActionLead {
  id: number;
  action: LeadAction & { id: number };
  lead: Lead & { id: number };
  companyName: string;
  sourceTouchpoint?: LeadTouchpoint;
}

export interface LeadWithTouchpoints extends Lead {
  id: number;
  touchpoints: LeadTouchpoint[];
}

export interface JobSearchListSettings {
  id: 1;
  leadStatuses: string[];
  newLeadStatus: string;
  contactedLeadStatus: string;
  touchpointStatuses: string[];
  responseStatuses: string[];
  touchpointTypes: string[];
  contactedTriggerStatuses: string[];
  followUpDelayDays: number;
}

export interface Application {
  id?: number;
  companyId: number;
  role: string;
  portal: string;
  jobLink: string;
  appliedDate: string;
  status: ApplicationStatus;
  notes: string;
  createdAt: number;
}

export interface Template {
  id?: number;
  type: TemplateType;
  title: string;
  subject: string;
  body: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface Achievement {
  id?: number;
  title: string;
  conciseVersion: string;
  detailedVersion: string;
  createdAt: number;
  updatedAt: number;
}

export interface ActivityLog {
  id?: number;
  entityType: EntityType;
  entityId: number;
  action: string;
  timestamp: number;
}

export interface ProductOutreachContact {
  id?: number;
  label: string;
  createdAt: number;
}

export interface ProductOutreachInteraction {
  id?: number;
  contactId: number;
  channel: ProductOutreachChannel;
  handle: string;
  context: string;
  createdAt: number;
}

export interface ProductOutreachContactWithInteractions
  extends ProductOutreachContact {
  id: number;
  interactions: ProductOutreachInteraction[];
}

export interface CompanyWithCounts extends Company {
  id: number;
  leadsCount: number;
  applicationsCount: number;
}

export interface GlobalSearchResult {
  type: "company" | "lead" | "application" | "action";
  id: number;
  title: string;
  subtitle: string;
  href: string;
}

export type TimeFilter =
  | "today"
  | "last7"
  | "last30"
  | "last90"
  | "all";

export interface DashboardStats {
  totalTouchpoints: number;
  linkedinTouchpoints: number;
  xTouchpoints: number;
  emailTouchpoints: number;
  linkedinMessageDrafts: number;
  emailDrafts: number;
  linkedinConnectionNotAccepted: number;
  linkedinConnectionNotAcceptedNotSnoozed: number;
  linkedinConnectionNotAcceptedSnoozed: number;
  linkedinMessagesNoReply: number;
  linkedinMessagesReplied: number;
  linkedinConnectionAccepted: number;
  linkedinConnectionAcceptedNotSnoozed: number;
  linkedinConnectionAcceptedSnoozed: number;
  emailNoReply: number;
  emailReplied: number;
  applicationsApplied: number;
  interviews: number;
  applicationsRejected: number;
  offers: number;
}

export interface DashboardCalendarItem {
  id: number;
  name: string;
  companyName: string;
  channel: LeadChannel;
  kind: "followUp" | "newConversation";
  href: string;
  date: string;
}

/** @deprecated Used only for import/migration from legacy backups */
export interface LegacyColdEmail {
  id?: number;
  companyId: number;
  leadId: number;
  role: string;
  sentDate: string;
  status: string;
  firstFollowUpDate: string;
  secondFollowUpDate: string;
  templateName: string;
  templateId: number | null;
  followUpTemplateId: number | null;
  notes: string;
  createdAt: number;
}
