import type { Metadata } from "next";
import { Suspense } from "react";
import { InventoryWorkspace } from "@/components/inventory/inventory-workspace";
import { LoadingState } from "@/components/shared/loading-state";

export const metadata: Metadata = { title: "Inventory · Akiba" };
export const instant = false;

export default function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<LoadingState phase="workspace" />}>
      <InventoryWorkspace searchParams={searchParams} />
    </Suspense>
  );
}
