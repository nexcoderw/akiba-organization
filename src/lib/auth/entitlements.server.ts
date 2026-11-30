import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { boundedJson, getAuthConfig } from "./backend.server";
import { isRecord } from "./contracts";
import { ownerCookies } from "./policy";

export const readOrganizationEntitlements = cache(
  async (): Promise<string[] | null> => {
    try {
      const config = getAuthConfig();
      const incoming = ownerCookies(
        (await cookies()).toString(),
        config.secure,
      );
      const response = await fetch(
        `${config.apiOrigin}/api/v1/owner/organizations/entitlements`,
        {
          headers: {
            Accept: "application/json",
            Origin: config.adminOrigin,
            Cookie: incoming.header,
          },
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(8000),
        },
      );
      const type = response.headers.get("content-type")?.split(";")[0].trim();
      if (!response.ok || type !== "application/json") {
        await response.body?.cancel();
        return null;
      }
      const result = await boundedJson(response, 4096);
      if (
        !isRecord(result) ||
        !Array.isArray(result.featureKeys) ||
        result.featureKeys.length > 32 ||
        !result.featureKeys.every(
          (key: unknown): key is string =>
            typeof key === "string" && /^[a-z][a-z0-9_.]{2,95}$/u.test(key),
        )
      )
        return null;
      return result.featureKeys;
    } catch {
      return null;
    }
  },
);
