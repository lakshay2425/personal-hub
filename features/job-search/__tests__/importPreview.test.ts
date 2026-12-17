import assert from "node:assert/strict";
import test from "node:test";

import {
  AmbiguousJobSearchMatchError,
  createJobSearchImportPlan,
  type ImportSnapshot,
} from "../repositories/importPreview";
import type { JobSearchBackupPayload } from "../repositories/importRepository";
import type { LeadTalkingPoint } from "../types";

const company = {
  id: 1,
  companyName: "Acme",
  sector: "Technology",
  website: "https://acme.example",
  linkedin: "",
  notes: "",
  createdAt: 1,
  updatedAt: 1,
};

const lead = {
  id: 10,
  companyId: 1,
  name: "Alex Doe",
  role: "Engineer",
  email: "alex@example.test",
  contactNumber: "",
  linkedin: "",
  xProfile: "",
  channel: "LinkedIn" as const,
  status: "New",
  notes: "",
  isAlumni: false,
  nextFollowUpDate: "",
  scheduledFirstFollowUpDate: "",
  createdAt: 1,
};

function payload(
  overrides: Partial<JobSearchBackupPayload> = {},
): JobSearchBackupPayload {
  return {
    version: 10,
    companies: [company],
    leads: [lead],
    applications: [],
    leadTouchpoints: [],
    templates: [],
    achievements: [],
    leadActions: [],
    leadActionLeads: [],
    leadTalkingPoints: [],
    listSettings: [],
    weeklyTargetSettings: [],
    ...overrides,
  };
}

function snapshot(
  overrides: Partial<ImportSnapshot> = {},
): ImportSnapshot {
  return {
    companies: [],
    leads: [],
    applications: [],
    touchpoints: [],
    templates: [],
    achievements: [],
    leadActions: [],
    leadActionLeads: [],
    talkingPoints: [],
    listSettings: {},
    ...overrides,
  };
}

test("classifies matching companies and leads by normalized name and company", () => {
  const plan = createJobSearchImportPlan(
    payload({
      companies: [{ ...company, companyName: " Acme " }],
      leads: [{ ...lead, name: " Alex   Doe " }],
    }),
    snapshot({
      companies: [{ ...company, id: 30 }],
      leads: [{ ...lead, id: 40, companyId: 30 }],
    }),
  );

  assert.equal(plan.companies[0].classification, "existing");
  assert.equal(plan.companies[0].existingId, 30);
  assert.equal(plan.leads[0].classification, "existing");
  assert.equal(plan.leads[0].existingId, 40);
});

test("previews a company LinkedIn URL change as a conflict", () => {
  const plan = createJobSearchImportPlan(
    payload({
      companies: [
        { ...company, linkedin: "https://linkedin.com/company/acme" },
      ],
    }),
    snapshot({
      companies: [{ ...company, id: 30 }],
    }),
  );

  assert.equal(plan.companies[0].classification, "conflict");
  assert.deepEqual(
    plan.companies[0].differences.map((difference) => difference.field),
    ["linkedin"],
  );
});

test("matches talking points by lead and creation time, and previews edits as conflicts", () => {
  const point: LeadTalkingPoint = {
    id: 20,
    leadId: 10,
    text: "Discuss the Vaultex architecture blog",
    createdAt: 50,
    updatedAt: 50,
  };
  const plan = createJobSearchImportPlan(
    payload({
      leadTalkingPoints: [
        { ...point, text: "Discuss the updated Vaultex architecture blog" },
        { ...point, id: 21, createdAt: 60, updatedAt: 60 },
      ],
    }),
    snapshot({
      companies: [{ ...company, id: 30 }],
      leads: [{ ...lead, id: 40, companyId: 30 }],
      talkingPoints: [{ ...point, leadId: 40 }],
    }),
  );

  assert.equal(plan.talkingPoints[0].classification, "conflict");
  assert.equal(plan.talkingPoints[0].existingId, 20);
  assert.deepEqual(
    plan.talkingPoints[0].differences.map((difference) => difference.field),
    ["text"],
  );
  assert.equal(plan.talkingPoints[1].classification, "new");
  assert.equal(plan.talkingPoints[1].relationship, "Alex Doe · Acme");
});

test("keeps same-named leads at different companies distinct", () => {
  const otherCompany = { ...company, id: 2, companyName: "Other Co" };
  const plan = createJobSearchImportPlan(
    payload({
      companies: [company, otherCompany],
      leads: [
        lead,
        { ...lead, id: 11, companyId: 2 },
      ],
    }),
    snapshot({
      companies: [{ ...company, id: 30 }, { ...otherCompany, id: 31 }],
      leads: [{ ...lead, id: 40, companyId: 30 }],
    }),
  );

  assert.equal(plan.leads[0].classification, "existing");
  assert.equal(plan.leads[1].classification, "new");
});

test("previews a LinkedIn response-state mismatch as conflict and a new event as new", () => {
  const existingTouchpoint = {
    id: 80,
    leadId: 40,
    channel: "LinkedIn" as const,
    type: "Connection Request",
    purpose: "",
    status: "Sent",
    responseStatus: "Not accepted",
    templateId: null,
    context: "",
    occurredAt: 100,
    createdAt: 100,
  };
  const plan = createJobSearchImportPlan(
    payload({
      leadTouchpoints: [
        { ...existingTouchpoint, id: 8, leadId: 10, responseStatus: "Accepted" },
        {
          ...existingTouchpoint,
          id: 9,
          leadId: 10,
          type: "Message",
          occurredAt: 200,
        },
      ],
    }),
    snapshot({
      companies: [{ ...company, id: 30 }],
      leads: [{ ...lead, id: 40, companyId: 30 }],
      touchpoints: [existingTouchpoint],
    }),
  );

  assert.equal(plan.touchpoints[0].classification, "conflict");
  assert.deepEqual(
    plan.touchpoints[0].differences.map((difference) => difference.field),
    ["responseStatus"],
  );
  assert.equal(plan.touchpoints[1].classification, "new");
});

test("classifies application updates as conflicts and distinct job links as new", () => {
  const existingApplication = {
    id: 70,
    companyId: 30,
    role: "Engineer",
    portal: "Company site",
    jobLink: "https://acme.example/jobs/1",
    appliedDate: "2026-01-01",
    status: "Applied" as const,
    notes: "",
    createdAt: 1,
  };
  const plan = createJobSearchImportPlan(
    payload({
      applications: [
        { ...existingApplication, id: 2, companyId: 1, status: "Interview" },
        {
          ...existingApplication,
          id: 3,
          companyId: 1,
          jobLink: "https://acme.example/jobs/2",
        },
      ],
    }),
    snapshot({
      companies: [{ ...company, id: 30 }],
      applications: [existingApplication],
    }),
  );

  assert.equal(plan.applications[0].classification, "conflict");
  assert.equal(plan.applications[1].classification, "new");
});

test("rejects ambiguous local company matches instead of choosing one silently", () => {
  assert.throws(
    () =>
      createJobSearchImportPlan(
        payload(),
        snapshot({
          companies: [{ ...company, id: 30 }, { ...company, id: 31 }],
        }),
      ),
    AmbiguousJobSearchMatchError,
  );
});

test("matches a shared task once and previews each lead status independently", () => {
  const task = {
    id: 5,
    title: "Write the blog",
    details: "Share the architecture update",
    createdAt: 500,
    updatedAt: 500,
  };
  const taskLead = {
    id: 6,
    actionId: 5,
    leadId: 10,
    sourceTouchpointId: null,
    status: "open" as const,
    dueDate: "2026-12-20",
    createdAt: 500,
    updatedAt: 500,
    completedAt: null,
  };
  const plan = createJobSearchImportPlan(
    payload({
      leadActions: [task],
      leadActionLeads: [taskLead],
    }),
    snapshot({
      companies: [{ ...company, id: 30 }],
      leads: [{ ...lead, id: 40, companyId: 30 }],
      leadActions: [{ ...task, id: 50 }],
      leadActionLeads: [
        {
          ...taskLead,
          id: 60,
          actionId: 50,
          leadId: 40,
          status: "inProgress",
          dueDate: "",
        },
      ],
    }),
  );

  assert.equal(plan.actions[0].classification, "existing");
  assert.equal(plan.actions[0].existingId, 50);
  assert.equal(plan.actionLinks[0].classification, "conflict");
  assert.deepEqual(
    plan.actionLinks[0].differences.map((difference) => difference.field),
    ["status", "dueDate"],
  );
});

test("previews standalone tasks without requiring a lead link", () => {
  const task = {
    id: 5,
    title: "Write the blog",
    details: "Share the architecture update",
    createdAt: 500,
    updatedAt: 500,
  };
  const plan = createJobSearchImportPlan(
    payload({ leadActions: [task], leadActionLeads: [] }),
    snapshot(),
  );

  assert.equal(plan.actions[0].classification, "new");
  assert.equal(plan.actions[0].incoming.title, task.title);
  assert.deepEqual(plan.actionLinks, []);
});
