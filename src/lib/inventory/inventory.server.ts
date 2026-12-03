import "server-only";

import { isRecord } from "../auth/contracts";
import { requestCatalog } from "../catalog/catalog.server";
import { isText, parsePage, skuPattern } from "../catalog/contracts";
import { isRoleId } from "../roles/contracts";
import { isBranchCode, isStockKind, stockQuantity } from "./contracts";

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
  const { code, name, quantity, active } = value;
  if (
    !isBranchCode(code) ||
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 120 ||
    typeof quantity !== "string" ||
    !stockQuantity.test(quantity) ||
    typeof active !== "boolean"
  )
    return null;
  return { code, name, quantity, active };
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
  } = value;
  if (
    !isRoleId(id) ||
    !isStockKind(kind) ||
    (source !== null && !isBranchCode(source)) ||
    (destination !== null && !isBranchCode(destination)) ||
    typeof quantity !== "string" ||
    !stockQuantity.test(quantity) ||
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
  };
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
      const { name, unit, canPost, branches, nextBranch } = body;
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
        Array.isArray(branches) &&
        branches.length <= 25
      ) {
        const locations = branches.map(parseBranch);
        if (locations.every((branch) => branch !== null)) {
          return {
            kind: "ready",
            name,
            unit,
            canPost,
            nextBranch,
            locations,
            movements,
          } as const;
        }
      }
    }
  } catch {
    return { kind: "unavailable" } as const;
  }
  return { kind: "unavailable" } as const;
}
