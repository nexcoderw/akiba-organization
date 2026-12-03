import assert from "node:assert/strict";
import { test } from "node:test";
import {
  navigationGroups,
  navigationLinks,
  plannedWorkspaces,
} from "../src/constant/navigation-links.ts";

test("lists all implemented organization workspaces in the sidebar", () => {
  assert.deepEqual(
    navigationLinks.map(({ href }) => href),
    [
      "/",
      "/team",
      "/workspace/products",
      "/roles",
      "/workspace/inventory",
      "/reports",
      "/branches",
      "/audit-logs",
    ],
  );
});

test("links each planned workspace once and preserves its route slug", () => {
  const links = navigationGroups.flatMap(({ links }) => links);
  assert.equal(new Set(links.map(({ href }) => href)).size, links.length);
  assert.equal(plannedWorkspaces.length, 11);
  assert.deepEqual(
    links.slice(navigationLinks.length).map(({ href }) => href),
    plannedWorkspaces.map(({ slug }) => `/workspace/${slug}`),
  );
});
