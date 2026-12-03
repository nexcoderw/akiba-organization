"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getAuthConfig } from "../auth/backend.server";
import { isRecord } from "../auth/contracts";
import { browserOriginAllowed } from "../auth/policy";
import { isRoleId } from "../roles/contracts";
import { requestCatalog, type CatalogPath } from "./catalog.server";
import {
  catalogHref,
  isCurrency,
  isKind,
  isText,
  moneyPattern,
  skuPattern,
  type CatalogResult,
} from "./contracts";

const invalid = {
  kind: "error",
  message: "Check the catalog details and try again.",
} as const;
const uncertain = {
  kind: "stale",
  message:
    "We couldn’t confirm the change. Review the catalog before trying again.",
} as const;

export async function saveCatalogItem(form: FormData): Promise<CatalogResult> {
  const action = form.get("action");
  if (action !== "create" && action !== "edit" && action !== "archive")
    return invalid;
  const rawId = form.get("id");
  const id = isRoleId(rawId) ? rawId : "";
  const rawVersion = form.get("version");
  const version =
    typeof rawVersion === "string" && /^[1-9][0-9]{0,9}$/u.test(rawVersion)
      ? Number(rawVersion)
      : 0;
  if (action !== "create" && (!id || version < 1 || version > 2_147_483_646))
    return invalid;

  let data: object = { expectedVersion: version };
  if (action !== "archive") {
    const name = form.get("name");
    const kind = form.get("kind");
    const rawSku = form.get("sku");
    const sku = typeof rawSku === "string" ? rawSku.trim().toUpperCase() : "";
    const unit = form.get("unit");
    const price = form.get("price");
    const rawCurrency = form.get("currency");
    const currency =
      typeof rawCurrency === "string" ? rawCurrency.trim().toUpperCase() : "";
    if (
      !isText(name, 160) ||
      !isKind(kind) ||
      (sku && !skuPattern.test(sku)) ||
      !isText(unit, 32) ||
      typeof price !== "string" ||
      !moneyPattern.test(price.trim()) ||
      !isCurrency(currency)
    )
      return invalid;
    data = {
      name: name.trim(),
      kind,
      sku: sku || null,
      unit: unit.trim(),
      price: price.trim(),
      currency,
      ...(action === "edit" ? { expectedVersion: version } : {}),
    };
  }

  try {
    if (
      !browserOriginAllowed(
        new Headers(await headers()),
        getAuthConfig().adminOrigin,
        true,
      )
    )
      return { kind: "error", message: "Reload the page and try again." };
    const path: CatalogPath =
      action === "create"
        ? "/catalog"
        : action === "archive"
          ? `/catalog/${id}/archive`
          : `/catalog/${id}`;
    const { status, body } = await requestCatalog(path, {
      method: action === "edit" ? "PATCH" : "POST",
      data,
    });
    if (status === 204) {
      revalidatePath(catalogHref);
      revalidatePath("/audit-logs");
      return {
        kind: "success",
        message:
          action === "archive"
            ? "Catalog item archived."
            : "Catalog item saved.",
      };
    }
    if (isRecord(body) && body.code === "CATALOG_SKU_CONFLICT")
      return {
        kind: "error",
        message: "This SKU already belongs to a catalog item.",
      };
    if (isRecord(body) && body.code === "STOCK_RESOURCE_CONFLICT")
      return {
        kind: "error",
        message:
          action === "archive"
            ? "Move or issue the remaining stock before archiving this item."
            : "A product with stock history must keep its type and unit.",
      };
    if (status === 400) return invalid;
    if (status === 401 || status === 403)
      return {
        kind: "error",
        message: "Your session doesn’t allow this catalog change.",
      };
    if (status === 404 || status === 412)
      return {
        kind: "stale",
        message: "This item changed. Review its latest details.",
      };
    if (status === 429)
      return {
        kind: "error",
        message: "Too many requests. Wait before trying again.",
      };
  } catch {
    return uncertain;
  }
  return uncertain;
}
