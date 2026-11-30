import type { Metadata } from "next";
import { FeatureWorkspace } from "@/components/plan-features/feature-workspace";

export const metadata: Metadata = { title: "Branches · Akiba" };
export const instant = false;

export default function BranchesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <FeatureWorkspace feature="branches" searchParams={searchParams} />;
}
