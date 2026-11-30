import type { Metadata } from "next";
import { FeatureWorkspace } from "@/components/plan-features/feature-workspace";

export const metadata: Metadata = { title: "Audit logs · Akiba" };
export const instant = false;

export default function AuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <FeatureWorkspace feature="audit" searchParams={searchParams} />;
}
