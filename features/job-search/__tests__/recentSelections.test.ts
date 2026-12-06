import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  parseRecentSelections,
  rememberSelection,
  sortByRecentSelection,
} from "../lib/recentSelections";

describe("recent role selections", () => {
  const roles = ["Sales", "Software Engineer", "Support", "Designer", "Developer"];

  it("keeps unused dropdowns alphabetical", () => {
    assert.deepEqual(sortByRecentSelection(roles, []), [
      "Designer", "Developer", "Sales", "Software Engineer", "Support",
    ]);
  });

  it("puts the most recently selected match first for any initial", () => {
    let recent = rememberSelection([], "Support");
    recent = rememberSelection(recent, "Software Engineer");
    recent = rememberSelection(recent, "Developer");
    const sorted = sortByRecentSelection(roles, recent);
    assert.deepEqual(sorted.filter((role) => role.startsWith("S")), [
      "Software Engineer", "Support", "Sales",
    ]);
    assert.deepEqual(sorted.filter((role) => role.startsWith("D")), [
      "Developer", "Designer",
    ]);
    assert.deepEqual(roles, ["Sales", "Software Engineer", "Support", "Designer", "Developer"]);
  });

  it("promotes repeated selections without duplicates and ignores clearing", () => {
    const recent = rememberSelection(["Software Engineer", "Support"], "Support");
    assert.deepEqual(recent, ["Support", "Software Engineer"]);
    assert.deepEqual(rememberSelection(recent, ""), recent);
    assert.deepEqual(sortByRecentSelection(roles, recent).slice(0, 2), recent);
  });

  it("restores persisted ordering without reintroducing removed options", () => {
    const recent = parseRecentSelections('["Removed role","Support","Support"]');
    assert.deepEqual(sortByRecentSelection(roles, recent), [
      "Support", "Designer", "Developer", "Sales", "Software Engineer",
    ]);
    assert.deepEqual(parseRecentSelections(null), []);
    assert.throws(() => parseRecentSelections('{"role":"Support"}'));
    assert.throws(() => parseRecentSelections('[12]'));
    assert.throws(() => parseRecentSelections('invalid json'));
  });
});
