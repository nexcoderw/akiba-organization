export const inventoryHref = "/workspace/inventory";

export const stockKinds = {
  receipt: "Stock in",
  issue: "Stock out",
  transfer: "Transfer",
  waste: "Record waste",
} as const;

export type StockKind = keyof typeof stockKinds;

export const stockQuantity = /^(?:0|[1-9][0-9]{0,14})(?:\.[0-9]{1,3})?$/u;
export const branchCode = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u;
export const operationId =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/iu;

export function isStockKind(value: unknown): value is StockKind {
  return typeof value === "string" && Object.hasOwn(stockKinds, value);
}

export function isBranchCode(value: unknown): value is string {
  return (
    typeof value === "string" && value.length <= 48 && branchCode.test(value)
  );
}

export function isStockDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^(?!0000)\d{4}-\d{2}-\d{2}$/u.test(value))
    return false;
  const date = new Date(value);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}
