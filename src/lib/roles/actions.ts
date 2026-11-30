"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getAuthConfig } from "../auth/backend.server";
import { isRecord } from "../auth/contracts";
import { browserOriginAllowed } from "../auth/policy";
import { getSession } from "../auth/session.server";
import { isRoleId, rolePermissionKeys } from "./contracts";
import { mutateRole, type RoleMutation } from "./roles.server";

function version(value: unknown): number | null {
  if (typeof value !== "string" || !/^[1-9]\d{0,9}$/u.test(value)) return null;
  const number = Number(value);
  return number <= 2_147_483_646 ? number : null;
}

function parse(form: FormData): RoleMutation | null {
  const action = form.get("action");
  const id = form.get("roleId");
  const permissionKeys = form.getAll("permissions");
  if (action === "create" || action === "update") {
    const name = form.get("name");
    const description = form.get("description");
    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 120 ||
      typeof description !== "string" ||
      description.length > 500
    )
      return null;
    if (action === "update") {
      const expectedVersion = version(form.get("version"));
      if (!isRoleId(id) || expectedVersion === null) return null;
      return {
        action,
        roleId: id,
        body: {
          expectedVersion,
          name: name.trim(),
          description: description.trim() || null,
        },
      };
    }
    const key = form.get("key");
    if (
      typeof key !== "string" ||
      key.length > 56 ||
      !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u.test(key) ||
      !rolePermissionKeys(permissionKeys)
    )
      return null;
    return {
      action,
      body: {
        name: name.trim(),
        key: `custom.${key}`,
        description: description.trim() || undefined,
        ...(permissionKeys.length ? { permissionKeys } : {}),
      },
    };
  }
  const expectedVersion = version(form.get("version"));
  if (!isRoleId(id) || expectedVersion === null) return null;
  if (action === "permissions" && rolePermissionKeys(permissionKeys))
    return { action, roleId: id, body: { expectedVersion, permissionKeys } };
  if (action === "disable" || action === "delete")
    return { action, roleId: id, body: { expectedVersion } };
  if (action === "assignments") {
    const membershipId = form.get("membershipId");
    const expectedMembershipVersion = version(form.get("membershipVersion"));
    const assign = form.get("assign");
    if (
      !isRoleId(membershipId) ||
      expectedMembershipVersion === null ||
      (assign !== "true" && assign !== "false")
    )
      return null;
    return {
      action,
      roleId: id,
      body: {
        expectedRoleVersion: expectedVersion,
        membershipId,
        expectedMembershipVersion,
        assign: assign === "true",
      },
    };
  }
  return null;
}

export async function changeOrganizationRole(
  form: FormData,
): Promise<string | null> {
  const mutation = parse(form);
  if (!mutation) return "Check the role details and try again.";
  try {
    const config = getAuthConfig();
    if (
      !browserOriginAllowed(
        new Headers(await headers()),
        config.adminOrigin,
        true,
      )
    ) {
      return "This request could not be verified. Reload the page.";
    }
    const session = await getSession();
    if (session.kind !== "authenticated") return "Sign in again to continue.";
    const result = await mutateRole(mutation);
    if (result.status === 204) {
      revalidatePath("/roles");
      return null;
    }
    const code = isRecord(result.body) ? result.body.code : undefined;
    if (code === "ORGANIZATION_ROLE_WRITES_UNAVAILABLE")
      return "Role changes are currently paused.";
    if (mutation.action === "create" && code === "RESOURCE_CONFLICT")
      return "The role could not be created. Check that its identifier is unique and try again.";
    if (result.status === 401) return "Sign in again to continue.";
    if (result.status === 403)
      return "Your role or plan does not allow this change.";
    if ([404, 409, 412].includes(result.status))
      return "The role or membership changed. Reload the page before trying again.";
    if (result.status === 400) return "Check the role details and try again.";
  } catch {
    // The request outcome might be unknown after a connection failure.
  }
  return "We could not confirm the change. Reload the page to check its status.";
}
