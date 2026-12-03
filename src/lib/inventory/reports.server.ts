import "server-only";

import { connection } from "next/server";
import { isRecord } from "../auth/contracts";
import { requestCatalog } from "../catalog/catalog.server";
import { isText } from "../catalog/contracts";
import { isStockDate } from "./contracts";

const quantityPattern = /^-?[0-9]{1,40}(?:\.[0-9]{1,3})?$/u;
const countPattern = /^[0-9]{1,20}$/u;
const day = 86_400_000;

export async function resolveStockReportDates(
  from: string | string[] | undefined,
  to: string | string[] | undefined,
) {
  if (from !== undefined && to !== undefined) return { from, to };

  await connection();
  const kigaliNow = Date.now() + 2 * 60 * 60 * 1000;
  return {
    from: from ?? new Date(kigaliNow - 29 * day).toISOString().slice(0, 10),
    to: to ?? new Date(kigaliNow).toISOString().slice(0, 10),
  };
}

function isQuantity(value: unknown): value is string {
  return typeof value === "string" && quantityPattern.test(value);
}

function isCount(value: unknown): value is string {
  return typeof value === "string" && countPattern.test(value);
}

function reportContext(value: Record<string, unknown>) {
  const { productName, branchName, unit, checkedAt } = value;
  if (
    !isText(productName, 160) ||
    typeof branchName !== "string" ||
    !branchName.trim() ||
    branchName.length > 120 ||
    !isText(unit, 32) ||
    !isText(checkedAt, 40) ||
    !Number.isFinite(Date.parse(checkedAt))
  )
    return null;
  return { productName, branchName, unit, checkedAt };
}

function parseReport(value: Record<string, unknown>) {
  const scope = reportContext(value);
  const {
    from,
    to,
    movementCount,
    received,
    issued,
    transferredIn,
    transferredOut,
    wasted,
    netChange,
  } = value;
  if (
    !scope ||
    !isStockDate(from) ||
    !isStockDate(to) ||
    !isCount(movementCount) ||
    !isQuantity(received) ||
    !isQuantity(issued) ||
    !isQuantity(transferredIn) ||
    !isQuantity(transferredOut) ||
    !isQuantity(wasted) ||
    !isQuantity(netChange)
  )
    return null;
  return {
    ...scope,
    from,
    to,
    movementCount,
    received,
    issued,
    transferredIn,
    transferredOut,
    wasted,
    netChange,
  };
}

function parseDifference(value: unknown) {
  if (
    !isRecord(value) ||
    !isStockDate(value.expiresOn) ||
    !isQuantity(value.expected) ||
    !isQuantity(value.recorded)
  )
    return null;
  return {
    expiresOn: value.expiresOn,
    expected: value.expected,
    recorded: value.recorded,
  };
}

function parseReconciliation(value: Record<string, unknown>) {
  const scope = reportContext(value);
  const {
    consistent,
    invalidDatedBalance,
    expected,
    recorded,
    expectedDated,
    recordedDated,
    lotMismatchCount,
    lotDifferences,
    next,
  } = value;
  if (
    !scope ||
    typeof consistent !== "boolean" ||
    typeof invalidDatedBalance !== "boolean" ||
    !isQuantity(expected) ||
    !isQuantity(recorded) ||
    !isQuantity(expectedDated) ||
    !isQuantity(recordedDated) ||
    !isCount(lotMismatchCount) ||
    !Array.isArray(lotDifferences) ||
    lotDifferences.length > 25 ||
    (next !== null && !isStockDate(next))
  )
    return null;
  const differences = lotDifferences.map(parseDifference);
  if (!differences.every((difference) => difference !== null)) return null;
  return {
    ...scope,
    consistent,
    invalidDatedBalance,
    expected,
    recorded,
    expectedDated,
    recordedDated,
    lotMismatchCount,
    differences,
    next,
  };
}

async function readResult<T>(
  productId: string,
  view: "report" | "reconciliation",
  query: URLSearchParams,
  parse: (value: Record<string, unknown>) => T | null,
) {
  try {
    const { status, body } = await requestCatalog(
      `/inventory/${productId}/${view}`,
      { query },
    );
    if (
      status === 403 &&
      isRecord(body) &&
      body.code === "ORGANIZATION_FEATURE_NOT_ENTITLED"
    )
      return { kind: "locked" } as const;
    if (status === 401 || status === 403) return { kind: "denied" } as const;
    if (status === 404) return { kind: "missing" } as const;
    if (status === 400) return { kind: "invalid" } as const;
    if (status === 429) return { kind: "limited" } as const;
    if (status === 200 && isRecord(body)) {
      const data = parse(body);
      if (data) return { kind: "ready", data } as const;
    }
  } catch {
    return { kind: "unavailable" } as const;
  }
  return { kind: "unavailable" } as const;
}

export function readStockReport(productId: string, query: URLSearchParams) {
  return readResult(productId, "report", query, parseReport);
}

export function readStockReconciliation(
  productId: string,
  query: URLSearchParams,
) {
  return readResult(productId, "reconciliation", query, parseReconciliation);
}
