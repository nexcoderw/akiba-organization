import assert from "node:assert/strict";
import { test } from "node:test";
import { navigationLinks } from "../src/constant/navigation-links.ts";

test("lists all implemented organization workspaces in the sidebar", () => {
  assert.deepEqual(
    navigationLinks.map(({ href }) => href),
    ["/", "/team", "/roles", "/reports", "/branches", "/audit-logs"],
  );
});
