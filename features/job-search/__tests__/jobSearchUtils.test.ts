import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  formatHandleDisplay,
  getContactDisplayTitle,
  getInteractionUrl,
} from "../lib/productOutreachUtils";
import {
  backfillLeadProfileFields,
  getLeadSocialProfiles,
  getLinkedInProfileUrls,
  getLeadProfileUrl,
  normalizeProfileUrl,
} from "../lib/leadProfileUtils";
import {
  getTouchpointInlineActions,
  materializeTouchpointQuickUpdate,
} from "../lib/touchpointInlineActions";
import { isInitialSentMessage } from "../lib/followUpScheduling";
import {
  isTemplatePlaceholder,
  splitBodyWithPlaceholders,
} from "../lib/templatePlaceholders";
import {
  filterTouchpointsByWeek,
  groupLeadsByCompany,
  leadHasAnyTouchpoint,
  matchesLeadContactFilters,
} from "../lib/leadListUtils";
import {
  DEFAULT_SNOOZE_PRESETS,
  formatSnoozeDate,
  getDefaultSnoozePreset,
  getSnoozeDate,
  isLeadSnoozed,
  normalizeSnoozePresets,
} from "../lib/snoozeUtils";
import { validateJobSearchBackup } from "../repositories/importRepository";
import type {
  Company,
  LeadWithTouchpoints,
  ProductOutreachChannel,
} from "../types";

function lead(
  id: number,
  companyId: number,
  channel: LeadWithTouchpoints["channel"] = "LinkedIn",
  touchpoints: LeadWithTouchpoints["touchpoints"] = [],
): LeadWithTouchpoints {
  return {
    id,
    companyId,
    name: `Lead ${id}`,
    role: "Engineer",
    email: "",
    linkedin: "",
    xProfile: "",
    channel,
    status: "New",
    notes: "",
    isAlumni: false,
    createdAt: new Date(2026, 5, 3).getTime(),
    touchpoints,
  };
}

function company(id: number): Company {
  return {
    id,
    companyName: `Company ${id}`,
    sector: "",
    website: "",
    linkedin: "",
    notes: "",
    createdAt: 1,
    updatedAt: 1,
  };
}

describe("Job Search profile URL helpers", () => {
  it("normalizes bare profile domains and preserves http(s) URLs", () => {
    assert.equal(normalizeProfileUrl(" linkedin.com/in/a "), "https://linkedin.com/in/a");
    assert.equal(normalizeProfileUrl("http://x.com/a"), "http://x.com/a");
    assert.equal(normalizeProfileUrl(""), "");
  });

  it("uses only the selected social channel and backfills legacy X profiles", () => {
    const linkedInLead = lead(1, 1, "LinkedIn");
    linkedInLead.linkedin = "linkedin.com/in/a";
    assert.equal(getLeadProfileUrl(linkedInLead), "https://linkedin.com/in/a");
    assert.equal(getLeadProfileUrl(lead(2, 1, "Email")), null);

    const xLead = lead(3, 1, "X");
    xLead.linkedin = "x.com/legacy";
    const backfilled = backfillLeadProfileFields(xLead);
    assert.equal(backfilled.xProfile, "x.com/legacy");
    assert.equal(getLeadProfileUrl(backfilled), "https://x.com/legacy");
  });

  it("returns available LinkedIn and X profile URLs regardless of outreach channel", () => {
    const item = lead(1, 1, "Email");
    item.linkedin = "linkedin.com/in/alex";
    item.xProfile = "https://x.com/alex";

    assert.deepEqual(getLeadSocialProfiles(item), {
      linkedin: "https://linkedin.com/in/alex",
      xProfile: "https://x.com/alex",
    });
  });

  it("backfills legacy X profile data and rejects non-social URLs", () => {
    const legacy = lead(1, 1, "X");
    legacy.linkedin = "x.com/alex";
    assert.deepEqual(getLeadSocialProfiles(legacy), {
      linkedin: null,
      xProfile: "https://x.com/alex",
    });

    const invalid = lead(2, 1, "LinkedIn");
    invalid.linkedin = "https://example.com/alex";
    invalid.xProfile = "javascript:alert(1)";
    assert.deepEqual(getLeadSocialProfiles(invalid), {
      linkedin: null,
      xProfile: null,
    });
  });

  it("collects unique LinkedIn URLs and excludes empty or non-LinkedIn values", () => {
    const first = lead(1, 1, "LinkedIn");
    first.linkedin = " linkedin.com/in/alex/ ";
    const duplicate = lead(2, 1, "Email");
    duplicate.linkedin = "https://www.linkedin.com/in/alex/";
    const invalid = lead(3, 1);
    invalid.linkedin = "https://example.com/not-linkedin";

    assert.deepEqual(getLinkedInProfileUrls([
      first,
      duplicate,
      invalid,
      lead(4, 1),
    ]), ["https://linkedin.com/in/alex"]);
  });
});

describe("product outreach formatting", () => {
  const cases: [ProductOutreachChannel, string, string | null][] = [
    ["Instagram", "@@name", "https://instagram.com/name"],
    ["LinkedIn", "linkedin.com/in/name", "https://linkedin.com/in/name"],
    ["X", "@name", "https://x.com/name"],
    ["X", "https://x.com/name", "https://x.com/name"],
    ["Email", "person@example.com", "mailto:person@example.com"],
    ["X", " ", null],
  ];

  for (const [channel, handle, expectedUrl] of cases) {
    it(`builds the correct interaction URL for ${channel} ${handle}`, () => {
      assert.equal(getInteractionUrl(channel, handle), expectedUrl);
    });
  }

  it("formats handles and chooses a fallback display title", () => {
    assert.equal(formatHandleDisplay("Instagram", "@@name"), "@name");
    assert.equal(formatHandleDisplay("X", "name"), "@name");
    assert.equal(formatHandleDisplay("Email", "   "), "—");
    assert.equal(
      getContactDisplayTitle("", [{ channel: "X", handle: "name" }]),
      "@name",
    );
    assert.equal(getContactDisplayTitle("", []), "Untitled contact");
    assert.equal(getContactDisplayTitle(" Custom ", []), "Custom");
  });
});

describe("template placeholder parsing", () => {
  it("splits supported placeholders and retains surrounding text", () => {
    assert.deepEqual(
      splitBodyWithPlaceholders("Hi {{name}} at {{company}}!"),
      ["Hi ", "{{name}}", " at ", "{{company}}", "!"],
    );
  });

  it("recognizes only the supported placeholder tokens", () => {
    assert.equal(isTemplatePlaceholder("{{name}}"), true);
    assert.equal(isTemplatePlaceholder("{{role}}"), true);
    assert.equal(isTemplatePlaceholder("{{unknown}}"), false);
    assert.deepEqual(splitBodyWithPlaceholders("plain text"), ["plain text"]);
  });
});

describe("lead list helpers", () => {
  it("groups leads by company alphabetically and names missing companies safely", () => {
    const leads = [lead(1, 2), lead(2, 1), lead(3, 9)];
    const companies = new Map<number, Company>([
      [1, { id: 1, companyName: "Zeta", sector: "", website: "", linkedin: "", notes: "", createdAt: 0, updatedAt: 0 }],
      [2, { id: 2, companyName: "Acme", sector: "", website: "", linkedin: "", notes: "", createdAt: 0, updatedAt: 0 }],
    ]);
    assert.deepEqual(
      groupLeadsByCompany(leads, companies).map(({ companyName, leads: group }) => [
        companyName,
        group.map(({ id }) => id),
      ]),
      [["Acme", [1]], ["Unknown", [3]], ["Zeta", [2]]],
    );
  });

  it("reports touchpoint presence and filters by selected week", () => {
    const item = lead(1, 1, "LinkedIn", [
      {
        id: 1,
        leadId: 1,
        channel: "LinkedIn",
        type: "Message",
        status: "Sent",
        responseStatus: "Not responded",
        templateId: null,
        context: "",
        occurredAt: new Date(2026, 5, 3).getTime(),
        createdAt: 1,
      },
      {
        id: 2,
        leadId: 1,
        channel: "LinkedIn",
        type: "Message",
        status: "Sent",
        responseStatus: "Not responded",
        templateId: null,
        context: "",
        occurredAt: new Date(2026, 5, 10).getTime(),
        createdAt: 2,
      },
    ]);
    assert.equal(leadHasAnyTouchpoint(item), true);
    assert.equal(filterTouchpointsByWeek(item.touchpoints, null).length, 2);
    assert.equal(filterTouchpointsByWeek(item.touchpoints, "2026-06-01").length, 1);
    assert.equal(leadHasAnyTouchpoint(lead(2, 1)), false);
  });

  it("composes email and contact-number presence filters", () => {
    const both = lead(1, 1);
    both.email = "lead@example.com";
    both.contactNumber = "1234567890";
    const emailOnly = lead(2, 1);
    emailOnly.email = "lead@example.com";

    assert.equal(matchesLeadContactFilters(emailOnly, false, false), true);
    assert.equal(matchesLeadContactFilters(emailOnly, true, false), true);
    assert.equal(matchesLeadContactFilters(emailOnly, false, true), false);
    assert.equal(matchesLeadContactFilters(emailOnly, true, true), false);
    assert.equal(matchesLeadContactFilters(both, true, true), true);
  });
});

describe("lead snooze helpers", () => {
  it("treats missing, expired, and today snooze dates as not snoozed", () => {
    assert.equal(isLeadSnoozed({}, "2026-06-10"), false);
    assert.equal(
      isLeadSnoozed({ snoozedUntil: "2026-06-09" }, "2026-06-10"),
      false,
    );
    assert.equal(
      isLeadSnoozed({ snoozedUntil: "2026-06-10" }, "2026-06-10"),
      false,
    );
    assert.equal(
      isLeadSnoozed({ snoozedUntil: "2026-06-11" }, "2026-06-10"),
      true,
    );
    assert.equal(
      isLeadSnoozed({ snoozedUntil: "2026-02-31" }, "2026-06-10"),
      false,
    );
  });

  it("calculates preset dates as local calendar days", () => {
    assert.equal(getSnoozeDate(7, "2026-06-10"), "2026-06-17");
    assert.equal(getSnoozeDate(30, "2026-06-10"), "2026-07-10");
    assert.throws(() => getSnoozeDate(0, "2026-06-10"));
    assert.equal(formatSnoozeDate("2026-06-11"), "11 Jun");
  });

  it("normalizes presets and keeps exactly one usable default", () => {
    assert.deepEqual(normalizeSnoozePresets(null), DEFAULT_SNOOZE_PRESETS);
    assert.deepEqual(
      normalizeSnoozePresets([
        { label: "Later", days: 5, isDefault: false },
        { label: "Soon", days: 2, isDefault: true },
      ]),
      [
        { label: "Later", days: 5, isDefault: false },
        { label: "Soon", days: 2, isDefault: true },
      ],
    );
    assert.deepEqual(
      normalizeSnoozePresets([
        { label: "Later", days: 5, isDefault: false },
        { label: "Soon", days: 2, isDefault: false },
      ]).map(({ isDefault }) => isDefault),
      [true, false],
    );
    assert.equal(
      getDefaultSnoozePreset(normalizeSnoozePresets([])).label,
      "1 week",
    );
  });

  it("accepts older backups without snooze fields", () => {
    const legacyCompany = { ...company(1) };
    Reflect.deleteProperty(legacyCompany, "linkedin");
    const backup = validateJobSearchBackup({
      version: 7,
      companies: [legacyCompany],
      leads: [
        lead(1, 1),
        {
          ...lead(2, 1),
          snoozedUntil: "2026-06-20",
          snoozeReason: "Waiting for role to open",
        },
      ],
      applications: [],
      activityLogs: [],
    });

    assert.equal(backup.leads[0].snoozedUntil, undefined);
    assert.equal(backup.leads[0].snoozeReason, undefined);
    assert.equal(backup.leads[1].snoozedUntil, "2026-06-20");
    assert.equal(backup.leads[1].snoozeReason, "Waiting for role to open");
    assert.equal(backup.companies[0].linkedin, "");
  });

  it("preserves custom lead statuses in current backups", () => {
    const backup = validateJobSearchBackup({
      version: 8,
      companies: [company(1)],
      leads: [{ ...lead(1, 1), status: "Prospect" }],
      applications: [],
    });

    assert.equal(backup.leads[0].status, "Prospect");
    assert.deepEqual(backup.leadActions, []);
    assert.deepEqual(backup.leadActionLeads, []);
  });

  it("validates version 9 shared tasks and per-lead status links", () => {
    const backup = validateJobSearchBackup({
      version: 9,
      companies: [company(1)],
      leads: [lead(1, 1)],
      applications: [],
      leadTouchpoints: [],
      leadActions: [
        {
          id: 8,
          title: "Write the blog",
          details: "Share the architecture update",
          createdAt: 100,
          updatedAt: 100,
        },
      ],
      leadActionLeads: [
        {
          id: 9,
          actionId: 8,
          leadId: 1,
          sourceTouchpointId: null,
          status: "inProgress",
          dueDate: "2026-12-20",
          createdAt: 100,
          updatedAt: 101,
          completedAt: null,
        },
      ],
    });

    assert.equal(backup.version, 10);
    assert.equal(backup.leadActions[0].title, "Write the blog");
    assert.equal(backup.leadActionLeads[0].status, "inProgress");
  });

  it("validates talking points in version 10 backups and normalizes their text", () => {
    const backup = validateJobSearchBackup({
      version: 10,
      companies: [company(1)],
      leads: [lead(1, 1)],
      applications: [],
      leadActions: [],
      leadActionLeads: [],
      leadTalkingPoints: [
        {
          id: 12,
          leadId: 1,
          text: "  Discuss the Vaultex architecture  ",
          createdAt: 100,
          updatedAt: 100,
        },
      ],
    });

    assert.equal(backup.version, 10);
    assert.equal(
      backup.leadTalkingPoints[0].text,
      "Discuss the Vaultex architecture",
    );
  });

  it("accepts standalone tasks without lead links in version 10 backups", () => {
    const backup = validateJobSearchBackup({
      version: 10,
      companies: [company(1)],
      leads: [lead(1, 1)],
      applications: [],
      leadActions: [
        {
          id: 8,
          title: "Write the blog",
          details: "Share the architecture update",
          createdAt: 100,
          updatedAt: 100,
        },
      ],
      leadActionLeads: [],
      leadTalkingPoints: [],
    });

    assert.equal(backup.leadActions.length, 1);
    assert.equal(backup.leadActionLeads.length, 0);
  });

  it("rejects a task lead link to a touchpoint belonging to another lead", () => {
    assert.throws(() =>
      validateJobSearchBackup({
        version: 9,
        companies: [company(1)],
        leads: [lead(1, 1), lead(2, 1)],
        applications: [],
        leadTouchpoints: [
          {
            id: 4,
            leadId: 2,
            channel: "LinkedIn",
            type: "Message",
            purpose: "",
            status: "Sent",
            responseStatus: "Not responded",
            templateId: null,
            context: "",
            occurredAt: 100,
            createdAt: 100,
          },
        ],
        leadActions: [
          {
            id: 8,
            title: "Write the blog",
            details: "",
            createdAt: 100,
            updatedAt: 100,
          },
        ],
        leadActionLeads: [
          {
            id: 9,
            actionId: 8,
            leadId: 1,
            sourceTouchpointId: 4,
            status: "open",
            dueDate: "",
            createdAt: 100,
            updatedAt: 100,
            completedAt: null,
          },
        ],
      }),
    );
  });

  it("rejects leads whose company is missing from the backup", () => {
    assert.throws(() =>
      validateJobSearchBackup({
        version: 8,
        companies: [],
        leads: [lead(1, 1)],
        applications: [],
      }),
    );
  });

  it("ignores legacy Product Outreach and activity-log backup fields", () => {
    const backup = validateJobSearchBackup({
      version: 8,
      companies: [company(1)],
      leads: [lead(1, 1)],
      applications: [],
      activityLogs: [{ id: 1 }],
      productOutreachContacts: [{ id: 1 }],
      productOutreachInteractions: [{ id: 1 }],
    });

    assert.equal("activityLogs" in backup, false);
    assert.equal("productOutreachContacts" in backup, false);
    assert.equal("productOutreachInteractions" in backup, false);
  });

  it("imports older leads without outreach schedule fields as unscheduled", () => {
    const backup = validateJobSearchBackup({
      version: 7,
      companies: [company(1)],
      leads: [lead(1, 1)],
      applications: [],
      activityLogs: [],
    });

    assert.equal(backup.leads[0].nextFollowUpDate, "");
    assert.equal(backup.leads[0].scheduledFirstFollowUpDate, "");
    assert.equal(backup.leads[0].scheduledFirstFollowUpTouchpointId, undefined);
    assert.equal(backup.leads[0].followUpDelayDays, undefined);
  });

  it("preserves touchpoint purposes and defaults missing purposes during import", () => {
    const backup = validateJobSearchBackup({
      version: 7,
      companies: [company(1)],
      leads: [lead(1, 1)],
      applications: [],
      activityLogs: [],
      leadTouchpoints: [
        {
          leadId: 1,
          channel: "LinkedIn",
          type: "Message Draft",
          purpose: "First follow-up",
          status: "Draft",
          responseStatus: "Not responded",
          templateId: null,
          context: "Hello",
          occurredAt: 1,
          createdAt: 1,
        },
        {
          leadId: 1,
          channel: "Email",
          type: "Message",
          status: "Draft",
          responseStatus: "Not responded",
          templateId: null,
          context: "Hi",
          occurredAt: 2,
          createdAt: 2,
        },
      ],
    });

    assert.equal(backup.leadTouchpoints[0].purpose, "First follow-up");
    assert.equal(backup.leadTouchpoints[1].purpose, "");
  });
});

describe("touchpoint inline actions", () => {
  it("shows accept only for pending LinkedIn connection requests", () => {
    const connectionRequest = {
      id: 1,
      leadId: 1,
      channel: "LinkedIn" as const,
      type: "Connection Request",
      status: "Sent",
      responseStatus: "Not accepted",
      templateId: null,
      context: "",
      occurredAt: Date.now(),
      createdAt: Date.now(),
    };

    assert.deepEqual(getTouchpointInlineActions(connectionRequest), [
      {
        id: "accept",
        label: "Accept",
        update: { responseStatus: "Accepted" },
      },
    ]);
  });

  it("converts a sent LinkedIn message draft into a current sent message", () => {
    const draft = {
      id: 1,
      leadId: 1,
      channel: "LinkedIn" as const,
      type: "Message Draft",
      status: "Draft",
      responseStatus: "Not responded",
      templateId: null,
      context: "Hello",
      occurredAt: 100,
      createdAt: 100,
    };
    const actions = getTouchpointInlineActions(draft);

    assert.deepEqual(actions, [
      {
        id: "sent",
        label: "Sent",
        update: { type: "Message", status: "Sent" },
      },
    ]);

    const update = materializeTouchpointQuickUpdate(actions[0], () => 500);
    assert.deepEqual(update, {
      type: "Message",
      status: "Sent",
      occurredAt: 500,
    });
    assert.equal(isInitialSentMessage({ ...draft, ...update }), true);
  });

  it("shows replied for sent messages and follow-ups that are not yet replied", () => {
    const cases = [
      {
        type: "Message",
        channel: "Email" as const,
      },
      {
        type: "Follow-up",
        channel: "LinkedIn" as const,
      },
      {
        type: "Message Draft",
        channel: "LinkedIn" as const,
      },
      {
        type: "First Follow-up",
        channel: "Email" as const,
      },
      {
        type: "Second Follow-up",
        channel: "Email" as const,
      },
    ];

    for (const item of cases) {
      assert.deepEqual(
        getTouchpointInlineActions({
          id: 1,
          leadId: 1,
          channel: item.channel,
          type: item.type,
          status: "Sent",
          responseStatus: "Not responded",
          templateId: null,
          context: "",
          occurredAt: Date.now(),
          createdAt: Date.now(),
        }),
        [
          {
            id: "replied",
            label: "Replied",
            update: { responseStatus: "Replied" },
          },
        ],
      );
    }
  });

  it("hides inline actions when the touchpoint is already accepted or replied, or is not sent", () => {
    assert.deepEqual(
      getTouchpointInlineActions({
        id: 1,
        leadId: 1,
        channel: "LinkedIn",
        type: "Connection Request",
        status: "Sent",
        responseStatus: "Accepted",
        templateId: null,
        context: "",
        occurredAt: Date.now(),
        createdAt: Date.now(),
      }),
      [],
    );

    assert.deepEqual(
      getTouchpointInlineActions({
        id: 2,
        leadId: 1,
        channel: "Email",
        type: "Message",
        status: "Sent",
        responseStatus: "Replied",
        templateId: null,
        context: "",
        occurredAt: Date.now(),
        createdAt: Date.now(),
      }),
      [],
    );

    assert.deepEqual(
      getTouchpointInlineActions({
        id: 3,
        leadId: 1,
        channel: "LinkedIn",
        type: "Message",
        status: "Draft",
        responseStatus: "Not responded",
        templateId: null,
        context: "",
        occurredAt: Date.now(),
        createdAt: Date.now(),
      }),
      [],
    );
  });
});
