import "server-only";

import { cookies } from "next/headers";
import { boundedJson, getAuthConfig } from "../auth/backend.server";
import { isRecord } from "../auth/contracts";
import { ownerCookies } from "../auth/policy";
import { isRoleId } from "../roles/contracts";

const base = "/api/v1/owner/organizations";
const paths = {
  branches: "/branches",
  reports: "/reports/access",
  audit: "/audit-logs",
} as const;

export type Feature = keyof typeof paths;

export type BranchChange =
  | { kind: "create"; name: string; code: string }
  | { kind: "archive"; id: string };

export function isBranchCode(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 48 &&
    /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u.test(value)
  );
}

function date(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function count(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

type Branch = {
  id: string;
  name: string;
  code: string;
  archivedAt: string | null;
};

function branch(value: unknown): value is Branch {
  return (
    isRecord(value) &&
    isRoleId(value.id) &&
    typeof value.name === "string" &&
    value.name.length <= 120 &&
    isBranchCode(value.code) &&
    (value.archivedAt === null || date(value.archivedAt))
  );
}

type MembershipCount = { status: string; count: number };

function membershipCount(value: unknown): value is MembershipCount {
  return (
    isRecord(value) &&
    typeof value.status === "string" &&
    ["PENDING", "ACTIVE", "SUSPENDED", "REVOKED"].includes(value.status) &&
    count(value.count)
  );
}

export type AuditEvent = {
  id: string;
  occurredAt: string;
  action: string;
  actorMembershipId: string;
  targetMembershipId: string | null;
  targetRoleId: string | null;
  targetBranchId: string | null;
};

function auditEvent(value: unknown): value is AuditEvent {
  return (
    isRecord(value) &&
    isRoleId(value.id) &&
    date(value.occurredAt) &&
    typeof value.action === "string" &&
    /^[a-z][a-z_]{0,39}$/u.test(value.action) &&
    isRoleId(value.actorMembershipId) &&
    (value.targetMembershipId === null || isRoleId(value.targetMembershipId)) &&
    (value.targetRoleId === null || isRoleId(value.targetRoleId)) &&
    (value.targetBranchId === null || isRoleId(value.targetBranchId))
  );
}

const parse = {
  branches(value: unknown) {
    if (
      !isRecord(value) ||
      !Array.isArray(value.branches) ||
      value.branches.length > 25 ||
      !value.branches.every(branch) ||
      !(value.next === null || isBranchCode(value.next)) ||
      typeof value.canCreate !== "boolean" ||
      typeof value.canArchive !== "boolean"
    )
      return null;
    return {
      branches: value.branches,
      next: value.next,
      canCreate: value.canCreate,
      canArchive: value.canArchive,
    };
  },
  reports(value: unknown) {
    if (
      !isRecord(value) ||
      !date(value.windowStart) ||
      !date(value.asOf) ||
      !Array.isArray(value.memberships) ||
      value.memberships.length > 4 ||
      !value.memberships.every(membershipCount) ||
      !count(value.activeCustomRoles) ||
      !count(value.accessEvents)
    )
      return null;
    return {
      windowStart: value.windowStart,
      asOf: value.asOf,
      memberships: value.memberships,
      activeCustomRoles: value.activeCustomRoles,
      accessEvents: value.accessEvents,
    };
  },
  audit(value: unknown) {
    if (
      !isRecord(value) ||
      !Array.isArray(value.events) ||
      value.events.length > 100 ||
      !value.events.every(auditEvent) ||
      !(value.next === null || isRoleId(value.next))
    )
      return null;
    return { events: value.events, next: value.next };
  },
};

async function request(path: string, mutation?: BranchChange) {
  const config = getAuthConfig();
  const incoming = ownerCookies((await cookies()).toString(), config.secure);
  const headers = new Headers({
    Accept: "application/json, application/problem+json",
    Origin: config.adminOrigin,
    Cookie: incoming.header,
  });
  if (mutation) {
    if (!incoming.csrf) return { status: 403, body: null };
    headers.set("Content-Type", "application/json");
    headers.set("x-owner-csrf-token", incoming.csrf);
  }
  const response = await fetch(config.apiOrigin + base + path, {
    method: mutation ? "POST" : "GET",
    headers,
    ...(mutation
      ? {
          body: JSON.stringify(
            mutation.kind === "create"
              ? { name: mutation.name, code: mutation.code }
              : {},
          ),
        }
      : {}),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(20_000),
  });
  const type = response.headers.get("content-type")?.split(";")[0].trim();
  if (
    response.headers.has("set-cookie") ||
    (response.status !== 204 &&
      type !== "application/json" &&
      type !== "application/problem+json")
  ) {
    await response.body?.cancel();
    return { status: 502, body: null };
  }
  return {
    status: response.status,
    body: response.status === 204 ? null : await boundedJson(response, 65_536),
  };
}

async function read<T>(
  feature: Feature,
  parser: (value: unknown) => T | null,
  after?: string,
) {
  try {
    const query = after ? `?${new URLSearchParams({ after }).toString()}` : "";
    const { status, body } = await request(paths[feature] + query);
    if (status === 401) return { kind: "signed-out" } as const;
    if (status === 403) {
      return {
        kind:
          isRecord(body) && body.code === "ORGANIZATION_FEATURE_NOT_ENTITLED"
            ? "locked"
            : "denied",
      } as const;
    }
    if (status === 404) return { kind: "not-found" } as const;
    const data = status === 200 ? parser(body) : null;
    if (data !== null) return { kind: "ready", data } as const;
  } catch {
    // Connection and response validation failures share the unavailable state.
  }
  return { kind: "unavailable" } as const;
}

export function readBranches(after: unknown) {
  return read(
    "branches",
    parse.branches,
    isBranchCode(after) ? after : undefined,
  );
}

export function readReport() {
  return read("reports", parse.reports);
}

export function readAudit(after: unknown) {
  return read("audit", parse.audit, isRoleId(after) ? after : undefined);
}

export function changeBranch(mutation: BranchChange) {
  return request(
    mutation.kind === "create"
      ? paths.branches
      : `${paths.branches}/${encodeURIComponent(mutation.id)}/archive`,
    mutation,
  );
}
