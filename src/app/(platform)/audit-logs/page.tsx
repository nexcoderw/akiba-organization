import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BusinessActivity } from "@/components/catalog/business-activity";
import { FeatureWorkspace } from "@/components/plan-features/feature-workspace";
import { LoadingState } from "@/components/shared/loading-state";
import { PageHeader } from "@/components/shared/page-header";
import { auditHref } from "@/lib/catalog/contracts";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "Audit logs · Akiba" };
export const instant = false;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function AuditContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const business = params.view === "business";
  return (
    <div className={styles.workspace}>
      <PageHeader
        title="Audit logs"
        description="Review organization access and changes to business records."
      />
      <nav className={styles.tabs} aria-label="Audit views">
        <Link
          href="/audit-logs"
          prefetch={false}
          aria-current={!business ? "page" : undefined}
        >
          Access history
        </Link>
        <Link
          href={auditHref}
          prefetch={false}
          aria-current={business ? "page" : undefined}
        >
          Business activity
        </Link>
      </nav>
      {business ? (
        <BusinessActivity params={params} />
      ) : (
        <FeatureWorkspace
          feature="audit"
          searchParams={searchParams}
          showHeader={false}
        />
      )}
    </div>
  );
}

export default function AuditLogsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<LoadingState phase="workspace" />}>
      <AuditContent searchParams={searchParams} />
    </Suspense>
  );
}
