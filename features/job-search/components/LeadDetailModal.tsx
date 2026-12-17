"use client";

import { Modal } from "@/components/ui/Modal";

import { getLeadSocialProfiles } from "../lib/leadProfileUtils";
import { isLeadSnoozed } from "../lib/snoozeUtils";
import type { Company, LeadWithTouchpoints, Template } from "../types";
import { AlumniBadge } from "./AlumniBadge";
import { LeadCompanyButton } from "./LeadCompanyButton";
import { LeadEmailButton } from "./LeadEmailButton";
import { SnoozedBadge } from "./SnoozedBadge";
import { LeadSocialLinks } from "./LeadSocialLinks";
import { LeadTouchpointRow } from "./LeadTouchpointRow";
import { LeadActionsSection } from "./LeadActionsSection";
import { mobileActionClass } from "./MobileListCard";
import type { TouchpointQuickUpdate } from "../lib/touchpointInlineActions";

interface LeadDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  lead: LeadWithTouchpoints | null;
  company?: Company;
  templateMap: Map<number, Template>;
  onViewCompany: (company: Company) => void;
  onEditLead: () => void;
  onSnooze: () => void;
  onUnsnooze: () => void;
  onDeleteLead: () => void;
  onAddTouchpoint: () => void;
  onEditTouchpoint: (
    touchpoint: LeadWithTouchpoints["touchpoints"][number],
  ) => void;
  onDeleteTouchpoint: (
    touchpoint: LeadWithTouchpoints["touchpoints"][number],
  ) => void;
  onQuickTouchpointAction: (
    touchpoint: LeadWithTouchpoints["touchpoints"][number],
    update: TouchpointQuickUpdate,
  ) => Promise<void>;
}

export function LeadDetailModal({
  isOpen,
  onClose,
  lead,
  company,
  templateMap,
  onViewCompany,
  onEditLead,
  onSnooze,
  onUnsnooze,
  onDeleteLead,
  onAddTouchpoint,
  onEditTouchpoint,
  onDeleteTouchpoint,
  onQuickTouchpointAction,
}: LeadDetailModalProps) {
  if (!lead) return null;
  const profiles = getLeadSocialProfiles(lead);
  const isSnoozed = isLeadSnoozed(lead);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={lead.name} size="lg">
      <div className="space-y-6">
        <div>
          {lead.isAlumni === true ? (
            <div className="mb-3">
              <AlumniBadge />
            </div>
          ) : null}
          {isSnoozed && lead.snoozedUntil ? (
            <div className="mb-3">
              <SnoozedBadge until={lead.snoozedUntil} />
              {lead.snoozeReason?.trim() ? (
                <p className="mt-2 whitespace-pre-wrap text-sm text-zinc-600 dark:text-zinc-300">
                  {lead.snoozeReason}
                </p>
              ) : null}
            </div>
          ) : null}
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <span className="text-zinc-500 dark:text-zinc-400">Company</span>
              <div className="mt-0.5">
                <LeadCompanyButton company={company} onView={onViewCompany} />
              </div>
            </div>
            {lead.role ? (
              <div>
                <span className="text-zinc-500 dark:text-zinc-400">Role</span>
                <p className="mt-0.5 text-zinc-900 dark:text-zinc-50">
                  {lead.role}
                </p>
              </div>
            ) : null}
            {lead.email.trim() ? (
              <div>
                <span className="text-zinc-500 dark:text-zinc-400">Email</span>
                <div className="mt-0.5">
                  <LeadEmailButton email={lead.email} />
                </div>
              </div>
            ) : null}
            {lead.contactNumber?.trim() ? (
              <div>
                <span className="text-zinc-500 dark:text-zinc-400">Contact number</span>
                <p className="mt-0.5">
                  <a
                    href={`tel:${lead.contactNumber.replace(/[^\d+*#,;]/g, "")}`}
                    className="text-zinc-900 hover:underline dark:text-zinc-50"
                  >
                    {lead.contactNumber}
                  </a>
                </p>
              </div>
            ) : null}
            {profiles.linkedin || profiles.xProfile ? (
              <div>
                <span className="text-zinc-500 dark:text-zinc-400">
                  Social profiles
                </span>
                <div className="mt-1">
                  <LeadSocialLinks lead={lead} />
                </div>
              </div>
            ) : null}
          </div>

          {lead.notes ? (
            <div className="mt-4">
              <span className="text-sm text-zinc-500 dark:text-zinc-400">
                Notes
              </span>
              <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-700 dark:text-zinc-300">
                {lead.notes}
              </p>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onEditLead}
            className={mobileActionClass.edit}
          >
            Edit lead
          </button>
          {isSnoozed ? (
            <button
              type="button"
              onClick={onUnsnooze}
              className={mobileActionClass.edit}
            >
              Unsnooze
            </button>
          ) : (
            <button
              type="button"
              onClick={onSnooze}
              className={mobileActionClass.edit}
            >
              Snooze
            </button>
          )}
          <button
            type="button"
            onClick={onAddTouchpoint}
            className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Add touchpoint
          </button>
          <button
            type="button"
            onClick={onDeleteLead}
            className={mobileActionClass.delete}
          >
            Delete lead
          </button>
        </div>

        <LeadActionsSection
          lead={lead}
          companyName={company?.companyName ?? "Unknown company"}
          touchpoints={lead.touchpoints}
        />

        <div>
          <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            Touchpoints
          </h3>
          {lead.touchpoints.length === 0 ? (
            <p className="rounded-lg border border-dashed border-zinc-200 px-3 py-4 text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
              No touchpoints yet. Add one to log outreach.
            </p>
          ) : (
            <div className="space-y-3">
              {lead.touchpoints.map((touchpoint) => (
                <LeadTouchpointRow
                  key={touchpoint.id}
                  touchpoint={touchpoint}
                  templateMap={templateMap}
                  onEdit={() => onEditTouchpoint(touchpoint)}
                  onDelete={() => onDeleteTouchpoint(touchpoint)}
                  onQuickAction={onQuickTouchpointAction}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
