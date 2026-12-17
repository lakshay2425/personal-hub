import assert from "node:assert/strict";
import test from "node:test";

import {
  getLeadActionDueCategory,
  matchesLeadActionQuery,
  resolveLeadActionCompletedAt,
  sortLeadActions,
} from "../lib/leadActionUtils";
import type { LeadActionWithLead } from "../types";

function action(
  id: number,
  dueDate: string,
  createdAt: number,
): LeadActionWithLead {
  return {
    id,
    actionId: 1,
    leadId: 10,
    sourceTouchpointId: null,
    status: "open",
    dueDate,
    createdAt,
    updatedAt: createdAt,
    completedAt: null,
    action: {
      id: 1,
      title: `Task ${id}`,
      details: "",
      createdAt,
      updatedAt: createdAt,
    },
    lead: {
      id: 10,
      companyId: 20,
      name: "Alex Doe",
      role: "Engineer",
      email: "",
      contactNumber: "",
      linkedin: "",
      xProfile: "",
      channel: "LinkedIn",
      status: "New",
      notes: "",
      isAlumni: false,
      createdAt,
    },
    companyName: "Acme",
  };
}

test("sorts actions by due date, then creation date, with no-date actions last", () => {
  const sorted = sortLeadActions([
    action(1, "", 1),
    action(2, "2026-12-20", 5),
    action(3, "2026-12-20", 2),
    action(4, "2026-12-18", 9),
  ]);

  assert.deepEqual(
    sorted.map((item) => item.id),
    [4, 3, 2, 1],
  );
});

test("classifies optional action due dates against the current calendar date", () => {
  assert.equal(getLeadActionDueCategory("", "2026-12-17"), "no-date");
  assert.equal(
    getLeadActionDueCategory("2026-12-16", "2026-12-17"),
    "overdue",
  );
  assert.equal(
    getLeadActionDueCategory("2026-12-17", "2026-12-17"),
    "today",
  );
  assert.equal(
    getLeadActionDueCategory("2026-12-18", "2026-12-17"),
    "upcoming",
  );
});

test("searches shared task details and linked lead and company context", () => {
  const task = action(1, "", 1);
  task.action.details = "Share the architecture update";

  assert.equal(matchesLeadActionQuery(task, "architecture update"), true);
  assert.equal(matchesLeadActionQuery(task, "Alex Doe"), true);
  assert.equal(matchesLeadActionQuery(task, "Acme"), true);
  assert.equal(matchesLeadActionQuery(task, "not present"), false);
});

test("keeps completion timestamps on each task-lead status transition", () => {
  assert.equal(resolveLeadActionCompletedAt("open", null, "done", 200), 200);
  assert.equal(resolveLeadActionCompletedAt("done", 100, "done", 200), 100);
  assert.equal(
    resolveLeadActionCompletedAt("done", 100, "inProgress", 200),
    null,
  );
});
