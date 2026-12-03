import "server-only";

import { isRecord } from "../auth/contracts";
import { requestCatalog } from "../catalog/catalog.server";
import { isText, parsePage, skuPattern } from "../catalog/contracts";
import { isRoleId } from "../roles/contracts";
import {
  isBranchCode,
  isStockDate,
  isStockKind,
  stockQuantity,
} from "./contracts";

function isQuantity(value: unknown): value is string {
  return typeof value === "string" && stockQuantity.test(value);
}

function parseProduct(value: unknown) {
  if (!isRecord(value)) return null;
  const { id, name, sku, unit } = value;
  if (
    !isRoleId(id) ||
    !isText(name, 160) ||
    !isText(unit, 32) ||
    (sku !== null && (typeof sku !== "string" || !skuPattern.test(sku)))
  )
    return null;
  return { id, name, sku, unit };
}

function parseBranch(value: unknown) {
  if (!isRecord(value)) return null;
  const {
    code,
    name,
    quantity,
    active,
    usable,
    expired,
    expiring,
    threshold,
    lowStock,
  } = value;
  if (
    !isBranchCode(code) ||
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 120 ||
    !isQuantity(quantity) ||
    !isQuantity(usable) ||
    !isQuantity(expired) ||
    !isQuantity(expiring) ||
    (threshold !== null && !isQuantity(threshold)) ||
    typeof lowStock !== "boolean" ||
    typeof active !== "boolean"
  )
    return null;
  return {
    code,
    name,
    quantity,
    active,
    usable,
    expired,
    expiring,
    threshold,
    lowStock,
  };
}

function parseAlert(value: unknown) {
  if (!isRecord(value)) return null;
  const branch = parseBranch(value);
  const { productId, branchId, productName, unit } = value;
  if (
    !branch ||
    !isRoleId(productId) ||
    !isRoleId(branchId) ||
    !isText(productName, 160) ||
    !isText(unit, 32)
  )
    return null;
  return { ...branch, productId, branchId, productName, unit };
}

function parseLot(value: unknown) {
  if (
    !isRecord(value) ||
    !isStockDate(value.expiresOn) ||
    !isQuantity(value.quantity)
  )
    return null;
  return { expiresOn: value.expiresOn, quantity: value.quantity };
}

function parseMovement(value: unknown) {
  if (!isRecord(value)) return null;
  const {
    id,
    kind,
    source,
    destination,
    quantity,
    reason,
    actorName,
    occurredAt,
    earliestExpiry,
    datedQuantity,
  } = value;
  if (
    !isRoleId(id) ||
    !isStockKind(kind) ||
    (source !== null && !isBranchCode(source)) ||
    (destination !== null && !isBranchCode(destination)) ||
    !isQuantity(quantity) ||
    !isQuantity(datedQuantity) ||
    (earliestExpiry !== null && !isStockDate(earliestExpiry)) ||
    !isText(reason, 160) ||
    !isText(actorName, 160) ||
    !isText(occurredAt, 40) ||
    !Number.isFinite(Date.parse(occurredAt))
  )
    return null;
  return {
    id,
    kind,
    source,
    destination,
    quantity,
    reason,
    actorName,
    occurredAt,
    earliestExpiry,
    datedQuantity,
  };
}

export async function readStockAlerts(query: URLSearchParams) {
  try {
    const { status, body } = await requestCatalog("/inventory/alerts", {
      query,
    });
    if (status === 401 || status === 403) return { kind: "denied" } as const;
    if (
      status === 200 &&
      isRecord(body) &&
      typeof body.hasMore === "boolean" &&
      Array.isArray(body.items) &&
      body.items.length <= 25
    ) {
      const items = body.items.map(parseAlert);
      if (items.every((item) => item !== null))
        return { kind: "ready", items, hasMore: body.hasMore } as const;
    }
  } catch {
    return { kind: "unavailable" } as const;
  }
  return { kind: "unavailable" } as const;
}

export async function readStockProducts(query: URLSearchParams) {
  try {
    const { status, body } = await requestCatalog("/inventory", { query });
    if (status === 401 || status === 403) return { kind: "denied" } as const;
    if (status === 200 && isRecord(body)) {
      const page = parsePage(body.items, body.next, parseProduct);
      if (page) return { kind: "ready", ...page } as const;
    }
  } catch {
    return { kind: "unavailable" } as const;
  }
  return { kind: "unavailable" } as const;
}

export async function readStock(productId: string, query: URLSearchParams) {
  try {
    const { status, body } = await requestCatalog(`/inventory/${productId}`, {
      query,
    });
    if (status === 401 || status === 403) return { kind: "denied" } as const;
    if (status === 404) return { kind: "missing" } as const;
    if (status === 200 && isRecord(body)) {
      const { name, unit, canPost, branches, nextBranch, expiryLots, nextLot } =
        body;
      const movements = parsePage(
        body.movements,
        body.nextMovement,
        parseMovement,
      );
      if (
        movements &&
        isText(name, 160) &&
        isText(unit, 32) &&
        typeof canPost === "boolean" &&
        (nextBranch === null || isBranchCode(nextBranch)) &&
        (nextLot === null || isStockDate(nextLot)) &&
        Array.isArray(expiryLots) &&
        expiryLots.length <= 25 &&
        Array.isArray(branches) &&
        branches.length <= 25
      ) {
        const locations = branches.map(parseBranch);
        const lots = expiryLots.map(parseLot);
        if (
          locations.every((branch) => branch !== null) &&
          lots.every((lot) => lot !== null)
        ) {
          return {
            kind: "ready",
            name,
            unit,
            canPost,
            nextBranch,
            locations,
            movements,
            lots,
            nextLot,
          } as const;
        }
      }
    }
  } catch {
    return { kind: "unavailable" } as const;
  }
  return { kind: "unavailable" } as const;
}
