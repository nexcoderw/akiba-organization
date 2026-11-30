import type { Metadata } from "next";
import { FeatureWorkspace } from "@/components/plan-features/feature-workspace";

export const metadata: Metadata = { title: "Advanced reports · Akiba" };
export const instant = false;

export default function ReportsPage() {
  return <FeatureWorkspace feature="reports" />;
}
