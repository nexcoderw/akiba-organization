import { isRecord } from "../auth/contracts";
import { isRoleId } from "../roles/contracts";

export const catalogHref = "/workspace/products";
export const auditHref = "/audit-logs?view=business";

export type CatalogKind = "product" | "service";
export type CatalogItem = {
  id: string;
  name: string;
  kind: CatalogKind;
  sku: string | null;
  unit: string;
  price: string;
  currency: string;
  archivedAt: string | null;
  version: number;
};

export const auditActions = {
  catalog_item_created: "Item created",
  catalog_item_edited: "Item edited",
  catalog_item_archived: "Item archived",
  stock_received: "Stock received",
  stock_issued: "Stock issued",
  stock_transferred: "Stock transferred",
  stock_wasted: "Stock discarded",
  stock_threshold_changed: "Low-stock threshold changed",
} as const;

export type AuditAction = keyof typeof auditActions;
export type BusinessEvent = {
  id: string;
  actorName: string;
  actorMembershipId: string;
  action: string;
  resourceName: string;
  occurredAt: string;
  changes: { field: string; before: string | null; after: string | null }[];
};

export type CatalogResult = {
  kind: "success" | "error" | "stale";
  message: string;
};

export const moneyPattern = /^(?:0|[1-9][0-9]{0,12})(?:\.[0-9]{1,2})?$/u;
export const skuPattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/u;

export function isKind(value: unknown): value is CatalogKind {
  return value === "product" || value === "service";
}

export function isCurrency(value: unknown): value is string {
  return typeof value === "string" && /^[A-Z]{3}$/u.test(value);
}

export function isAuditAction(value: unknown): value is AuditAction {
  return typeof value === "string" && Object.hasOwn(auditActions, value);
}

export function isText(value: unknown, max: number): value is string {
  return (
    typeof value === "string" &&
    value.length >= 1 &&
    value.length <= max &&
    !/[\p{Cc}\p{Cs}]/u.test(value) &&
    !!value.trim()
  );
}

function isDate(value: unknown): value is string {
  return isText(value, 40) && Number.isFinite(Date.parse(value));
}

export function parseItem(value: unknown): CatalogItem | null {
  if (!isRecord(value)) return null;
  const { id, name, kind, sku, unit, price, currency, archivedAt, version } =
    value;
  if (
    !isRoleId(id) ||
    !isText(name, 160) ||
    !isKind(kind) ||
    (sku !== null && (typeof sku !== "string" || !skuPattern.test(sku))) ||
    !isText(unit, 32) ||
    typeof price !== "string" ||
    !moneyPattern.test(price) ||
    !isCurrency(currency) ||
    (archivedAt !== null && !isDate(archivedAt)) ||
    typeof version !== "number" ||
    !Number.isSafeInteger(version) ||
    version < 1
  )
    return null;
  return { id, name, kind, sku, unit, price, currency, archivedAt, version };
}

export function parseBusinessEvent(value: unknown): BusinessEvent | null {
  if (!isRecord(value)) return null;
  const {
    id,
    actorName,
    actorMembershipId,
    action,
    resourceName,
    occurredAt,
    changes,
  } = value;
  if (
    !isRoleId(id) ||
    !isRoleId(actorMembershipId) ||
    !isText(actorName, 160) ||
    !isText(action, 48) ||
    !isText(resourceName, 160) ||
    !isDate(occurredAt) ||
    !isRecord(changes)
  )
    return null;
  const fields = Object.entries(changes);
  if (fields.length > 20) return null;
  const delta: BusinessEvent["changes"] = [];
  for (const [field, change] of fields) {
    if (!isText(field, 48) || !isRecord(change)) return null;
    const { before, after } = change;
    if (
      (before !== null && !isText(before, 160)) ||
      (after !== null && !isText(after, 160))
    )
      return null;
    delta.push({ field, before, after });
  }
  return {
    id,
    actorName,
    actorMembershipId,
    action,
    resourceName,
    occurredAt,
    changes: delta,
  };
}

export function parsePage<T>(
  items: unknown,
  next: unknown,
  parse: (item: unknown) => T | null,
) {
  if (
    !Array.isArray(items) ||
    items.length > 25 ||
    (next !== null && !isRoleId(next))
  )
    return null;
  const results: T[] = [];
  for (const item of items) {
    const entry = parse(item);
    if (!entry) return null;
    results.push(entry);
  }
  return { items: results, next };
}
