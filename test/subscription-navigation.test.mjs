import assert from "node:assert/strict";
import { test } from "node:test";
import { navigationForSubscription } from "../src/constant/navigation-links.ts";

test("shows only Dashboard when plan features are absent or unavailable", () => {
  for (const keys of [null, [], ["organization.unrecognized_feature"]]) {
    assert.deepEqual(
      navigationForSubscription(keys).map(({ href }) => href),
      ["/"],
    );
  }
});

test("includes each paid route only for its matching feature key", () => {
  for (const [key, route] of [
    ["organization.roles_management", "/roles"],
    ["organization.advanced_reports", "/reports"],
    ["organization.branches", "/branches"],
    ["organization.audit_exports", "/audit-logs"],
  ]) {
    assert.deepEqual(
      navigationForSubscription([key]).map(({ href }) => href),
      ["/", route],
    );
  }
});
