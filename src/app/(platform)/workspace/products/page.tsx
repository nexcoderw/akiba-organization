import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogWorkspace } from "@/components/catalog/catalog-workspace";
import { LoadingState } from "@/components/shared/loading-state";

export const metadata: Metadata = { title: "Products & services · Akiba" };
export const instant = false;

export default function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<LoadingState phase="workspace" />}>
      <CatalogWorkspace searchParams={searchParams} />
    </Suspense>
  );
}
