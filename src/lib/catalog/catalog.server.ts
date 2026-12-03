import "server-only";

import { cookies } from "next/headers";
import { boundedJson, getAuthConfig } from "../auth/backend.server";
import { isRecord } from "../auth/contracts";
import { ownerCookies } from "../auth/policy";
import { parseBusinessEvent, parseItem, parsePage } from "./contracts";

const base = "/api/v1/owner/organizations";
export type CatalogPath =
  | "/catalog"
  | `/catalog/${string}`
  | "/inventory"
  | `/inventory/${string}`
  | "/audit-logs/business";

export async function requestCatalog(
  path: CatalogPath,
  options: {
    method?: "POST" | "PATCH";
    query?: URLSearchParams;
    data?: object;
  } = {},
) {
  const config = getAuthConfig();
  const incoming = ownerCookies((await cookies()).toString(), config.secure);
  if (!incoming.header) return { status: 401, body: null };
  const headers = new Headers({
    Accept: "application/json, application/problem+json",
    Cookie: incoming.header,
    Origin: config.adminOrigin,
  });
  if (options.method) {
    if (!incoming.csrf) return { status: 403, body: null };
    headers.set("x-owner-csrf-token", incoming.csrf);
    headers.set("Content-Type", "application/json");
  }
  const url = new URL(base + path, config.apiOrigin);
  url.search = options.query?.toString() ?? "";
  const response = await fetch(url, {
    method: options.method ?? "GET",
    headers,
    body: options.data ? JSON.stringify(options.data) : undefined,
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(options.method ? 25_000 : 22_000),
  });
  if (response.headers.has("set-cookie")) {
    await response.body?.cancel();
    return { status: 502, body: null };
  }
  if (response.status === 204) return { status: 204, body: null };
  const type = response.headers.get("content-type")?.split(";")[0].trim();
  if (type !== "application/json" && type !== "application/problem+json") {
    await response.body?.cancel();
    return { status: 502, body: null };
  }
  return {
    status: response.status,
    body: await boundedJson(response, 524_288),
  };
}

export async function readCatalog(query: URLSearchParams) {
  try {
    const { status, body } = await requestCatalog("/catalog", { query });
    if (status === 401 || status === 403) return { kind: "denied" } as const;
    if (
      status === 200 &&
      isRecord(body) &&
      typeof body.canManage === "boolean"
    ) {
      const page = parsePage(body.items, body.next, parseItem);
      if (page)
        return { kind: "ready", ...page, canManage: body.canManage } as const;
    }
  } catch {
    return { kind: "unavailable" } as const;
  }
  return { kind: "unavailable" } as const;
}

export async function readBusinessActivity(query: URLSearchParams) {
  try {
    const { status, body } = await requestCatalog("/audit-logs/business", {
      query,
    });
    if (status === 401 || status === 403) return { kind: "denied" } as const;
    if (status === 200 && isRecord(body)) {
      const page = parsePage(body.events, body.next, parseBusinessEvent);
      if (page) return { kind: "ready", ...page } as const;
    }
  } catch {
    return { kind: "unavailable" } as const;
  }
  return { kind: "unavailable" } as const;
}
