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
  | {
      kind: "invite";
      displayName: string;
      email: string;
      phoneNumber?: string;
      roleId: string;
      employeeId?: string;
    }
  | {
      kind: "add-employee";
      displayName: string;
      email: string;
      phoneNumber?: string;
    }
  | {
      kind: "edit-employee";
      id: string;
      expectedVersion: number;
      displayName: string;
      phoneNumber?: string;
    }
  | { kind: "remove-employee"; id: string }
  | {
      kind: "status";
      id: string;
      status: MembershipChange;
      expectedVersion: number;
    }
  | { kind: "profile"; id: string; fields: FormData }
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
        phoneNumber: operation.phoneNumber,
        roleId: operation.roleId,
        employeeId: operation.employeeId,
      };
      break;
    case "add-employee":
      path = `${base}/employees`;
      method = "POST";
      body = {
        displayName: operation.displayName,
        email: operation.email,
        phoneNumber: operation.phoneNumber,
      };
      break;
    case "edit-employee":
    case "remove-employee":
      if (!isRoleId(operation.id)) return { status: 400, body: null };
      path = `${base}/employees/${operation.id}`;
      method = operation.kind === "edit-employee" ? "PATCH" : "DELETE";
      if (operation.kind === "edit-employee") {
        body = {
          displayName: operation.displayName,
          phoneNumber: operation.phoneNumber,
          expectedVersion: operation.expectedVersion,
        };
      }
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
    case "profile":
      if (!isRoleId(operation.id)) return { status: 400, body: null };
      path = `${base}/members/${operation.id}/profile`;
      method = "PATCH";
      body = operation.fields;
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
  if (body && !(body instanceof FormData))
    headers.set("Content-Type", "application/json");

  const response = await fetch(config.apiOrigin + path, {
    method,
    headers,
    body:
      body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(
      operation.kind === "profile"
        ? 50_000
        : method === "GET"
          ? 22_000
          : 25_000,
    ),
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

export async function fetchTeamMemberPhoto(id: string): Promise<Response> {
  if (!isRoleId(id)) return new Response(null, { status: 404 });
  const config = getAuthConfig();
  const incoming = ownerCookies((await cookies()).toString(), config.secure);
  if (!incoming.header) return new Response(null, { status: 401 });
  const response = await fetch(
    `${config.apiOrigin}${base}/members/${id}/photo`,
    {
      headers: {
        Accept: "image/jpeg",
        Origin: config.adminOrigin,
        Cookie: incoming.header,
      },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(35_000),
    },
  );
  if (
    response.status === 200 &&
    !response.headers.has("set-cookie") &&
    response.headers.get("content-type")?.split(";")[0] === "image/jpeg" &&
    response.body
  )
    return new Response(response.body, {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": "image/jpeg",
        "Cross-Origin-Resource-Policy": "same-origin",
        "X-Content-Type-Options": "nosniff",
      },
    });

  await response.body?.cancel();
  const status = [401, 403, 404].includes(response.status)
    ? response.status
    : 502;
  return new Response(null, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
