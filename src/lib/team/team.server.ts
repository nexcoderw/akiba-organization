import "server-only";

import { cookies } from "next/headers";
import { boundedJson, getAuthConfig } from "../auth/backend.server";
import { ownerCookies } from "../auth/policy";
import { isRoleId } from "../roles/contracts";
import {
  parseTeamInvitation,
  parseTeamMember,
  parseTeamPage,
  type MembershipChange,
  type TeamRead,
} from "./contracts";

const base = "/api/v1/owner/organizations/team";

export type TeamOperation =
  | { kind: "members" | "invitations"; after?: string }
  | { kind: "invite"; displayName: string; email: string; roleId: string }
  | {
      kind: "status";
      id: string;
      status: MembershipChange;
      expectedVersion: number;
    }
  | { kind: "revoke"; id: string }
  | { kind: "accept"; invitationCode: string; password: string };

export async function requestTeam(operation: TeamOperation) {
  const config = getAuthConfig();
  const headers = new Headers({
    Accept: "application/json, application/problem+json",
    Origin: config.adminOrigin,
  });
  let path: string;
  let method = "GET";
  let body: object | undefined;

  switch (operation.kind) {
    case "members":
    case "invitations":
      path = `${base}/${operation.kind}`;
      if (isRoleId(operation.after)) path += `?after=${operation.after}`;
      break;
    case "invite":
      path = `${base}/invitations`;
      method = "POST";
      body = {
        displayName: operation.displayName,
        email: operation.email,
        roleId: operation.roleId,
      };
      break;
    case "status":
      if (!isRoleId(operation.id)) return { status: 400, body: null };
      path = `${base}/members/${operation.id}/status`;
      method = "PATCH";
      body = {
        status: operation.status,
        expectedVersion: operation.expectedVersion,
      };
      break;
    case "revoke":
      if (!isRoleId(operation.id)) return { status: 400, body: null };
      path = `${base}/invitations/${operation.id}/revoke`;
      method = "POST";
      break;
    case "accept":
      path = "/api/v1/team-enrollment/accept";
      method = "POST";
      body = {
        invitationCode: operation.invitationCode,
        password: operation.password,
      };
      break;
  }

  if (operation.kind !== "accept") {
    const incoming = ownerCookies((await cookies()).toString(), config.secure);
    if (!incoming.header) return { status: 401, body: null };
    headers.set("Cookie", incoming.header);
    if (method !== "GET") {
      if (!incoming.csrf) return { status: 403, body: null };
      headers.set("x-owner-csrf-token", incoming.csrf);
    }
  }
  if (body) headers.set("Content-Type", "application/json");

  const response = await fetch(config.apiOrigin + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(method === "GET" ? 22_000 : 25_000),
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
  return { status: response.status, body: await boundedJson(response, 65_536) };
}

async function read<T>(
  kind: "members" | "invitations",
  parseItem: (value: unknown) => T | null,
  after?: string,
): Promise<TeamRead<T>> {
  try {
    const result = await requestTeam({ kind, after });
    if (result.status === 401) return { kind: "signed-out" };
    if (result.status === 403) return { kind: "denied" };
    const page =
      result.status === 200 ? parseTeamPage(result.body, parseItem) : null;
    if (page) return { kind: "ready", page };
  } catch {
    return { kind: "unavailable" };
  }
  return { kind: "unavailable" };
}

export function readTeamMembers(after?: string) {
  return read("members", parseTeamMember, after);
}

export function readTeamInvitations(after?: string) {
  return read("invitations", parseTeamInvitation, after);
}
