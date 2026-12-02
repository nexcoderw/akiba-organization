"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getAuthConfig } from "../auth/backend.server";
import { isRecord } from "../auth/contracts";
import { browserOriginAllowed } from "../auth/policy";
import { getSession } from "../auth/session.server";
import { isRoleId } from "../roles/contracts";
import { readRoles } from "../roles/roles.server";
import {
  isMembershipChange,
  isTeamPhone,
  parseTeamInvitation,
  type TeamMutationResult,
} from "./contracts";
import { requestTeam, type TeamOperation } from "./team.server";

const unknownChange =
  "We couldn’t confirm the change. Refresh the team before trying again.";

function error(message: string): TeamMutationResult {
  return { kind: "error", message };
}

async function verifiedOrigin() {
  return browserOriginAllowed(
    new Headers(await headers()),
    getAuthConfig().adminOrigin,
    true,
  );
}

function parseVersion(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !/^[1-9]\d{0,9}$/u.test(value)) return null;
  const version = Number(value);
  return version <= 2_147_483_646 ? version : null;
}

function parseChange(form: FormData): TeamOperation | null {
  const kind = form.get("kind");
  if (
    kind === "invite" ||
    kind === "add-employee" ||
    kind === "edit-employee"
  ) {
    const displayName = form.get("displayName");
    const rawPhone = form.get("phoneNumber");
    const phoneNumber = typeof rawPhone === "string" ? rawPhone.trim() : "";
    if (
      typeof displayName !== "string" ||
      !displayName.trim() ||
      displayName.length > 160 ||
      /[\p{Cc}\p{Cs}]/u.test(displayName) ||
      (rawPhone !== null && typeof rawPhone !== "string") ||
      (phoneNumber !== "" && !isTeamPhone(phoneNumber))
    )
      return null;
    const details = {
      displayName: displayName.trim(),
      phoneNumber: phoneNumber || undefined,
    };
    if (kind === "edit-employee") {
      const id = form.get("id");
      const expectedVersion = parseVersion(form.get("version"));
      if (!isRoleId(id) || expectedVersion === null) return null;
      return { kind, id, expectedVersion, ...details };
    }
    const email = form.get("email");
    if (
      typeof email !== "string" ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email.trim())
    )
      return null;
    if (kind === "add-employee")
      return { kind, email: email.trim(), ...details };
    const roleId = form.get("roleId");
    const employeeId = form.get("employeeId");
    if (!isRoleId(roleId) || (employeeId !== null && !isRoleId(employeeId)))
      return null;
    return {
      kind,
      email: email.trim(),
      roleId,
      employeeId: employeeId ?? undefined,
      ...details,
    };
  }

  const id = form.get("id");
  if (!isRoleId(id)) return null;
  if (kind === "revoke" || kind === "remove-employee") return { kind, id };
  const status = form.get("status");
  const expectedVersion = parseVersion(form.get("version"));
  if (
    kind !== "status" ||
    !isMembershipChange(status) ||
    expectedVersion === null
  )
    return null;
  return { kind, id, status, expectedVersion };
}

export async function loadTeamRoleOptions(after?: string) {
  if (after !== undefined && !isRoleId(after))
    return { kind: "unavailable" } as const;
  try {
    if (!(await verifiedOrigin())) return { kind: "unavailable" } as const;
    const session = await getSession();
    if (session.kind !== "authenticated")
      return { kind: "unavailable" } as const;
    const result = await readRoles({ rolesAfter: after });
    if (result.kind !== "ready") return { kind: result.kind } as const;
    if (!result.data.writesEnabled) return { kind: "paused" } as const;
    const roles = result.data.roles
      .filter((role) => role.isActive && !role.isSystem && role.assignable)
      .map((role) => ({ value: role.id, label: role.name }));
    return { kind: "ready", roles, next: result.data.rolesNext } as const;
  } catch {
    return { kind: "unavailable" } as const;
  }
}

export async function changeTeam(form: FormData): Promise<TeamMutationResult> {
  const mutation = parseChange(form);
  if (!mutation) return error("Check the information and try again.");
  try {
    if (!(await verifiedOrigin()))
      return error("Reload the page and try again.");
    const session = await getSession();
    if (session.kind === "unauthenticated")
      return error("Sign in again to continue.");
    if (session.kind !== "authenticated")
      return error("Team changes are temporarily unavailable.");

    const result = await requestTeam(mutation);
    if (mutation.kind === "invite" && result.status === 201) {
      const invitation = parseTeamInvitation(result.body);
      if (!invitation) return { kind: "stale", message: unknownChange };
      revalidatePath("/team");
      return invitation.status === "sent"
        ? { kind: "success", message: "Invitation sent." }
        : {
            kind: "warning",
            message:
              "Delivery couldn’t be confirmed. Check the invitation before sending another.",
          };
    }
    if (result.status === 204) {
      revalidatePath("/team");
      if (mutation.kind === "add-employee")
        return {
          kind: "success",
          message: "Employee saved without portal access.",
        };
      if (mutation.kind === "edit-employee")
        return { kind: "success", message: "Employee updated." };
      if (mutation.kind === "remove-employee")
        return { kind: "success", message: "Employee removed." };
      return {
        kind: "success",
        message:
          mutation.kind === "revoke"
            ? "Invitation revoked."
            : "Member access updated.",
      };
    }

    const code = isRecord(result.body) ? result.body.code : undefined;
    if (result.status === 401) return error("Sign in again to continue.");
    if (code === "ORGANIZATION_ROLE_WRITES_UNAVAILABLE")
      return error("Team invitations are currently paused.");
    if (code === "ORGANIZATION_ROLES_NOT_ENTITLED")
      return error(
        "Your organization’s current plan does not include team invitations.",
      );
    if (result.status === 403)
      return error("You don’t have permission to make this change.");
    if (result.status === 429)
      return error("Too many requests. Wait before trying again.");
    if (result.status === 400)
      return error("Check the information and try again.");
    if (result.status === 409 && mutation.kind === "add-employee")
      return error("That email already belongs to a record in this team.");
    if (result.status === 409 && mutation.kind === "remove-employee")
      return error(
        "Revoke the outstanding invitation before removing this employee.",
      );
    if (mutation.kind === "invite" && result.status === 409)
      return {
        kind: "stale",
        message:
          "This email may already have a membership or an outstanding invitation. Check the team and invitations lists.",
      };
    if ([404, 409, 412].includes(result.status))
      return {
        kind: "stale",
        message: "This record has changed. Review its latest status.",
      };
  } catch {
    return { kind: "stale", message: unknownChange };
  }
  return { kind: "stale", message: unknownChange };
}

export async function acceptTeamInvitation(
  form: FormData,
): Promise<TeamMutationResult> {
  const code = form.get("invitationCode");
  const password = form.get("password");
  if (typeof code !== "string" || !/^[A-Za-z0-9_-]{43}$/u.test(code.trim()))
    return error("Enter the invitation code from your email.");
  if (
    typeof password !== "string" ||
    [...password].length < 8 ||
    password.length > 4096 ||
    new TextEncoder().encode(password).length > 4096 ||
    /\p{Cs}/u.test(password) ||
    form.get("confirmPassword") !== password
  )
    return error("Enter matching passwords of at least eight characters.");

  try {
    if (!(await verifiedOrigin()))
      return error("Reload the page and try again.");
    const result = await requestTeam({
      kind: "accept",
      invitationCode: code.trim(),
      password,
    });
    if (result.status === 204)
      return { kind: "success", message: "Your team invitation was accepted." };
    if (result.status === 401 || result.status === 404)
      return error(
        "This invitation is invalid, expired, or already used. If you’ve set your password, try signing in.",
      );
    if (result.status === 429)
      return error("Too many attempts. Wait before trying again.");
    const problem = isRecord(result.body) ? result.body.code : undefined;
    if (problem === "PASSWORD_POLICY_VIOLATION")
      return error(
        "Choose a stronger password that doesn’t contain your email address.",
      );
    if (result.status === 400)
      return error("Check your invitation code and password.");
  } catch {
    return error(
      "We couldn’t confirm setup. If you’ve already submitted this code, try signing in.",
    );
  }
  return error("Team setup is temporarily unavailable. Try again later.");
}

export async function updateTeamMemberProfile(
  form: FormData,
): Promise<TeamMutationResult> {
  const id = form.get("id");
  const version = form.get("version");
  const phone = form.get("phoneNumber");
  const displayName = form.get("displayName");
  const photo = form.get("photo");
  const remove = form.get("removePhoto") === "true";
  if (
    !isRoleId(id) ||
    typeof version !== "string" ||
    !/^[1-9]\d{0,9}$/u.test(version) ||
    Number(version) > 2_147_483_646 ||
    typeof displayName !== "string" ||
    !displayName.trim() ||
    displayName.length > 160 ||
    /[\p{Cc}\p{Cs}]/u.test(displayName) ||
    typeof phone !== "string" ||
    (phone.trim() !== "" && !isTeamPhone(phone.trim())) ||
    (photo !== null &&
      (!(photo instanceof File) ||
        photo.type !== "image/jpeg" ||
        photo.size === 0 ||
        photo.size > 256 * 1024 ||
        remove))
  )
    return error("Check the name, phone number and photo.");

  try {
    if (!(await verifiedOrigin()))
      return error("Reload the page and try again.");
    const session = await getSession();
    if (session.kind !== "authenticated")
      return error("Sign in to edit this profile.");

    const fields = new FormData();
    fields.set("expectedVersion", version);
    fields.set("displayName", displayName.trim());
    fields.set("phoneNumber", phone.trim());
    if (remove) fields.set("removePhoto", "true");
    if (photo instanceof File) fields.set("photo", photo, "photo.jpg");
    const result = await requestTeam({ kind: "profile", id, fields });
    if (result.status === 204) {
      revalidatePath("/team");
      return { kind: "success", message: "Team profile updated." };
    }
    if (result.status === 403)
      return error("You don’t have permission to edit this profile.");
    if (result.status === 401) return error("Sign in again to continue.");
    if (result.status === 400 || result.status === 413)
      return error("Check the phone number and choose a smaller photo.");
    if (result.status === 429)
      return error("Too many profile updates. Wait before trying again.");
    if ([404, 409, 412].includes(result.status))
      return {
        kind: "stale",
        message: "This profile changed. Review its latest details.",
      };
  } catch {
    return { kind: "stale", message: unknownChange };
  }
  return { kind: "stale", message: unknownChange };
}
