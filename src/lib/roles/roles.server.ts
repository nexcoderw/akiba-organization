import "server-only";

import { cookies } from "next/headers";
import { boundedJson, getAuthConfig } from "../auth/backend.server";
import { isRecord } from "../auth/contracts";
import { ownerCookies } from "../auth/policy";
import { isRoleId, parseRoleWorkspace } from "./contracts";

const base = "/api/v1/owner/organizations/roles";

export type RoleQuery = {
  roleId?: string;
  rolesAfter?: string;
  membersAfter?: string;
};

export type RoleMutation =
  | { action: "create"; body: object }
  | {
      action: "update" | "delete" | "permissions" | "disable" | "assignments";
      roleId: string;
      body: object;
    };

async function request(
  path: string,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  body?: object,
) {
  const config = getAuthConfig();
  const incoming = ownerCookies((await cookies()).toString(), config.secure);
  const headers = new Headers({
    Accept: "application/json, application/problem+json",
    Origin: config.adminOrigin,
    Cookie: incoming.header,
  });
  if (body) {
    if (!incoming.csrf) return { status: 403, body: null };
    headers.set("Content-Type", "application/json");
    headers.set("x-owner-csrf-token", incoming.csrf);
  }

  const response = await fetch(config.apiOrigin + base + path, {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(25_000),
  });
  if (response.headers.has("set-cookie")) {
    await response.body?.cancel();
    return { status: 502, body: null };
  }
  if (response.status === 204) return { status: 204, body: null };
  const type = response.headers.get("content-type")?.split(";")[0].trim();
  if (type !== "application/json" && type !== "application/problem+json") {
    await response.body?.cancel();
    return { status: 502, body: null };
  }
  return {
    status: response.status,
    body: await boundedJson(response, 65_536),
  };
}

export async function readRoles(query: RoleQuery) {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    if (isRoleId(value)) params.set(name, value);
  }
  try {
    const response = await request(`?${params.toString()}`, "GET");
    if (
      response.status === 403 &&
      isRecord(response.body) &&
      response.body.code === "ORGANIZATION_ROLES_NOT_ENTITLED"
    ) {
      return { kind: "locked" } as const;
    }
    if (response.status === 401) return { kind: "signed-out" } as const;
    if (response.status === 403) return { kind: "denied" } as const;
    if (response.status === 404) return { kind: "not-found" } as const;
    const data =
      response.status === 200 ? parseRoleWorkspace(response.body) : null;
    return data
      ? ({ kind: "ready", data } as const)
      : ({ kind: "unavailable" } as const);
  } catch {
    return { kind: "unavailable" } as const;
  }
}

export function mutateRole(mutation: RoleMutation) {
  if (mutation.action === "create") return request("", "POST", mutation.body);
  if (!isRoleId(mutation.roleId))
    return Promise.resolve({ status: 400, body: null });
  if (mutation.action === "update" || mutation.action === "delete") {
    return request(
      `/${mutation.roleId}`,
      mutation.action === "update" ? "PATCH" : "DELETE",
      mutation.body,
    );
  }
  return request(
    `/${mutation.roleId}/${mutation.action}`,
    mutation.action === "permissions" ? "PATCH" : "POST",
    mutation.body,
  );
}
