"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getAuthConfig } from "../auth/backend.server";
import { browserOriginAllowed } from "../auth/policy";
import { isRoleId } from "../roles/contracts";
import {
  changeBranch,
  isBranchCode,
  type BranchChange,
} from "./features.server";

export async function submitBranch(form: FormData): Promise<string | null> {
  const action = form.get("action");
  const id = form.get("branchId");
  const name = form.get("name");
  const code = form.get("code");
  let change: BranchChange;
  if (
    action === "create" &&
    typeof name === "string" &&
    name.trim() &&
    name.length <= 120 &&
    isBranchCode(code)
  ) {
    change = { kind: "create", name: name.trim(), code };
  } else if (action === "archive" && isRoleId(id)) {
    change = { kind: "archive", id };
  } else {
    return "Check the branch details and try again.";
  }

  try {
    const { adminOrigin } = getAuthConfig();
    if (
      !browserOriginAllowed(new Headers(await headers()), adminOrigin, true)
    ) {
      return "This request could not be verified. Reload the page.";
    }
    const { status } = await changeBranch(change);
    if (status === 204) {
      revalidatePath("/branches");
      return null;
    }
    if (status === 401) return "Sign in again to continue.";
    if (status === 403) return "Your role or plan does not allow this change.";
    if (status === 409)
      return change.kind === "archive"
        ? "Move or issue the remaining stock before archiving this branch."
        : "This branch code is already in use.";
    if (status === 404)
      return "This branch is unavailable. Refresh the branch list.";
    if (status === 400) return "Check the branch details and try again.";
  } catch {
    // Confirm via a fresh read before retrying a mutation after a network failure.
  }
  return "We could not confirm the change. Refresh the branch list before retrying.";
}
