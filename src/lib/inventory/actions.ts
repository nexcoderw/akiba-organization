"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getAuthConfig } from "../auth/backend.server";
import { isRecord } from "../auth/contracts";
import { browserOriginAllowed } from "../auth/policy";
import { requestCatalog } from "../catalog/catalog.server";
import { isText } from "../catalog/contracts";
import {
  inventoryHref,
  isBranchCode,
  isStockKind,
  isStockDate,
  operationId,
  stockQuantity,
} from "./contracts";

const stockErrors = new Map([
  ["STOCK_INSUFFICIENT", "There is not enough stock at the source branch."],
  [
    "STOCK_LIMIT_EXCEEDED",
    "The destination balance would exceed the supported quantity.",
  ],
  [
    "STOCK_MOVEMENT_CONFLICT",
    "This operation key was already used. Review the movement history.",
  ],
  ["STOCK_RESOURCE_CONFLICT", "Choose an active product and active branches."],
  [
    "STOCK_EXPIRY_CONFLICT",
    "Check the expiry date and the available quantity for the stock you selected.",
  ],
]);

const invalid = {
  kind: "error",
  message: "Check the branches, quantity, and reason.",
} as const;
const uncertain = {
  kind: "retry",
  message: "The outcome is uncertain. Retry this same movement to confirm it.",
} as const;

export async function postStock(form: FormData) {
  const productId = form.get("productId");
  const key = form.get("operationId");
  const kind = form.get("kind");
  const rawSource = form.get("source");
  const rawDestination = form.get("destination");
  const source =
    typeof rawSource === "string" ? rawSource.trim().toLowerCase() : "";
  const destination =
    typeof rawDestination === "string"
      ? rawDestination.trim().toLowerCase()
      : "";
  const rawQuantity = form.get("quantity");
  const quantity = typeof rawQuantity === "string" ? rawQuantity.trim() : "";
  const reason = form.get("reason");
  const rawExpiry = form.get("expiresOn");
  const expiresOn = typeof rawExpiry === "string" ? rawExpiry : "";
  if (
    typeof productId !== "string" ||
    !operationId.test(productId) ||
    typeof key !== "string" ||
    !operationId.test(key) ||
    !isStockKind(kind) ||
    (kind === "receipt" ? source !== "" : !isBranchCode(source)) ||
    (kind === "issue" || kind === "waste"
      ? destination !== ""
      : !isBranchCode(destination)) ||
    (expiresOn !== "" &&
      (!isStockDate(expiresOn) || (kind !== "receipt" && kind !== "waste"))) ||
    (kind === "transfer" && source === destination) ||
    !stockQuantity.test(quantity) ||
    !/[1-9]/u.test(quantity) ||
    !isText(reason, 160)
  )
    return invalid;

  try {
    if (
      !browserOriginAllowed(
        new Headers(await headers()),
        getAuthConfig().adminOrigin,
        true,
      )
    )
      return {
        kind: "error",
        message: "Reload the page and try again.",
      } as const;
    const { status, body } = await requestCatalog(
      `/inventory/${productId}/movements`,
      {
        method: "POST",
        data: {
          operationId: key,
          kind,
          source: source || undefined,
          destination: destination || undefined,
          quantity,
          expiresOn: expiresOn || undefined,
          reason: reason.trim(),
        },
      },
    );
    if (status === 204) {
      revalidatePath(inventoryHref);
      revalidatePath("/audit-logs");
      return { kind: "success", message: "Stock movement recorded." } as const;
    }
    if (isRecord(body) && typeof body.code === "string") {
      const message = stockErrors.get(body.code);
      if (message) return { kind: "error", message } as const;
    }
    if (status === 400) return invalid;
    if (status === 401 || status === 403)
      return {
        kind: "error",
        message: "Your session does not allow stock posting.",
      } as const;
    if (status === 404)
      return {
        kind: "error",
        message: "This product is unavailable.",
      } as const;
    if (status === 429)
      return {
        kind: "retry",
        message: "Too many requests. Wait, then retry this same movement.",
      } as const;
  } catch {
    return uncertain;
  }
  return uncertain;
}

export async function saveStockThreshold(
  form: FormData,
): Promise<string | null> {
  const productId = form.get("productId");
  const branch = form.get("branch");
  const value = form.get("threshold");
  if (
    typeof productId !== "string" ||
    !operationId.test(productId) ||
    !isBranchCode(branch) ||
    typeof value !== "string" ||
    (value.trim() && !stockQuantity.test(value.trim()))
  )
    return "Enter a valid low-stock threshold or leave it blank to clear it.";

  try {
    if (
      !browserOriginAllowed(
        new Headers(await headers()),
        getAuthConfig().adminOrigin,
        true,
      )
    )
      return "Reload the page and try again.";
    const { status } = await requestCatalog(
      `/inventory/${productId}/threshold`,
      {
        method: "PATCH",
        data: { branch, quantity: value.trim() || null },
      },
    );
    if (status === 204) {
      revalidatePath(inventoryHref);
      revalidatePath("/audit-logs");
      return null;
    }
    if (status === 401 || status === 403)
      return "Your session does not allow threshold changes.";
    if (status === 404 || status === 409)
      return "The product or branch is no longer available.";
    if (status === 400) return "Check the threshold and try again.";
  } catch {
    return "We couldn’t confirm the change. Refresh the branch balance before trying again.";
  }
  return "We couldn’t confirm the change. Refresh the branch balance before trying again.";
}
