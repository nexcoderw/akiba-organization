import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/shared/button";
import { Icon } from "@/components/shared/icon";
import { Input } from "@/components/shared/input";
import { LoadingState } from "@/components/shared/loading-state";
import {
  isBranchCode,
  readAudit,
  readBranches,
  readReport,
  type Feature,
} from "@/lib/plan-features/features.server";
import { isRoleId } from "@/lib/roles/contracts";
import { BranchForm } from "./branch-form";
import styles from "./feature-workspace.module.css";

const copy = {
  reports: {
    title: "Advanced reports",
    href: "/reports",
    description: "Review team access, custom roles and recent activity.",
  },
  branches: {
    title: "Branches",
    href: "/branches",
    description: "Manage the directory of locations for your organization.",
  },
  audit: {
    title: "Audit logs",
    href: "/audit-logs",
    description: "Review access and branch changes from the past 90 days.",
  },
} as const;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
type Branches = Extract<
  Awaited<ReturnType<typeof readBranches>>,
  { kind: "ready" }
>["data"];
type Report = Extract<
  Awaited<ReturnType<typeof readReport>>,
  { kind: "ready" }
>["data"];
type Audit = Extract<
  Awaited<ReturnType<typeof readAudit>>,
  { kind: "ready" }
>["data"];

const dateTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Kigali",
});
const numbers = new Intl.NumberFormat("en-RW");

function Notice({
  kind,
  feature,
}: {
  kind: "signed-out" | "denied" | "locked" | "unavailable" | "not-found";
  feature: Feature;
}) {
  const { href, title } = copy[feature];
  if (kind === "signed-out") {
    redirect(`/login?expired=1&next=${encodeURIComponent(href)}`);
  }
  const notices = {
    locked: [
      feature === "audit"
        ? "Your plan excludes audit log exports"
        : `Your plan excludes ${title.toLowerCase()}`,
      "Ask your platform administrator about adding this feature to your plan.",
    ],
    denied: [
      "Access is restricted",
      "Ask your organization owner for permission to use this feature.",
    ],
    unavailable: [
      "This feature is temporarily unavailable",
      "Refresh the page to try again.",
    ],
    "not-found": [
      "This page of results is unavailable",
      "Return to the first page to see the latest results.",
    ],
  };
  const [heading, message] = notices[kind];
  return (
    <section className={styles.card}>
      <Icon name={kind === "locked" || kind === "denied" ? "lock" : "info"} />
      <h2>{heading}</h2>
      <p>{message}</p>
      {kind === "not-found" && <Link href={href}>Return to first page</Link>}
    </section>
  );
}

function Pagination({
  href,
  current,
  next,
}: {
  href: string;
  current: boolean;
  next: string | null;
}) {
  if (!current && !next) return null;
  return (
    <nav aria-label="Result pages" className={styles.links}>
      {current && <Link href={href}>First page</Link>}
      {next && (
        <Link
          href={`${href}?after=${encodeURIComponent(next)}`}
          prefetch={false}
        >
          Next page
        </Link>
      )}
    </nav>
  );
}

function BranchDirectory({ data, paged }: { data: Branches; paged: boolean }) {
  return (
    <>
      {data.canCreate && (
        <section className={styles.card}>
          <h2>Add a branch</h2>
          <BranchForm>
            <input type="hidden" name="action" value="create" />
            <div className={styles.fields}>
              <Input
                id="branch-name"
                name="name"
                label="Branch name"
                placeholder="Kimihurura"
                maxLength={120}
                required
              />
              <Input
                id="branch-code"
                name="code"
                label="Branch code"
                placeholder="kimihurura"
                hint="Start with a letter. Use lowercase letters, numbers and hyphens."
                pattern="[a-z][a-z0-9]*(?:-[a-z0-9]+)*"
                maxLength={48}
                required
              />
            </div>
            <Button type="submit" loadingLabel="Adding branch…">
              Add branch
            </Button>
          </BranchForm>
        </section>
      )}
      <section className={styles.card}>
        <h2>Branch directory</h2>
        {data.branches.length === 0 ? (
          <p>There are no branches on this page.</p>
        ) : (
          <ul className={styles.branches}>
            {data.branches.map((branch) => (
              <li key={branch.id}>
                <div>
                  <strong>{branch.name}</strong>
                  <span>{branch.code}</span>
                  <span>
                    {branch.archivedAt
                      ? `Archived ${dateTime.format(new Date(branch.archivedAt))} (Kigali)`
                      : "Active"}
                  </span>
                </div>
                {data.canArchive && !branch.archivedAt && (
                  <details>
                    <summary>
                      Archive <span className="sr-only">{branch.name}</span>
                    </summary>
                    <p>The branch history and code will be kept.</p>
                    <BranchForm>
                      <input type="hidden" name="action" value="archive" />
                      <input type="hidden" name="branchId" value={branch.id} />
                      <Button variant="danger" type="submit" size="sm">
                        Confirm archive{" "}
                        <span className="sr-only">{branch.name}</span>
                      </Button>
                    </BranchForm>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
        <Pagination href="/branches" current={paged} next={data.next} />
      </section>
    </>
  );
}

const membershipStates = [
  ["ACTIVE", "Active members"],
  ["PENDING", "Pending memberships"],
  ["SUSPENDED", "Suspended memberships"],
  ["REVOKED", "Revoked memberships"],
] as const;

function AccessReport({ data }: { data: Report }) {
  const metrics = [
    ...membershipStates.map(([status, label]) => ({
      label,
      value:
        data.memberships.find((item) => item.status === status)?.count ?? 0,
    })),
    { label: "Active custom roles", value: data.activeCustomRoles },
    { label: "Access and branch events in 30 days", value: data.accessEvents },
  ];
  return (
    <section className={styles.card}>
      <h2>Access overview</h2>
      <p>
        Snapshot as of {dateTime.format(new Date(data.asOf))} Kigali time.
        Activity totals start on {dateTime.format(new Date(data.windowStart))}.
      </p>
      <dl className={styles.metrics}>
        {metrics.map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{numbers.format(value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function AuditLog({ data, after }: { data: Audit; after: string | undefined }) {
  const download = after
    ? `/api/organization/audit-export?after=${encodeURIComponent(after)}`
    : "/api/organization/audit-export";
  return (
    <section className={styles.card}>
      <h2>Recent activity</h2>
      {data.events.length === 0 ? (
        <p>No activity was recorded on this page.</p>
      ) : (
        <>
          <a href={download} className={styles.download}>
            Download this page as CSV
          </a>
          <div
            className={styles.table}
            tabIndex={0}
            role="region"
            aria-label="Audit events"
          >
            <table>
              <thead>
                <tr>
                  <th scope="col">Event</th>
                  <th scope="col">Time (Kigali)</th>
                  <th scope="col">Actor membership</th>
                </tr>
              </thead>
              <tbody>
                {data.events.map((event) => (
                  <tr key={event.id}>
                    <td>{event.action.replaceAll("_", " ")}</td>
                    <td>
                      <time dateTime={event.occurredAt}>
                        {dateTime.format(new Date(event.occurredAt))}
                      </time>
                    </td>
                    <td>{event.actorMembershipId}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <Pagination
        href="/audit-logs"
        current={Boolean(after)}
        next={data.next}
      />
    </section>
  );
}

async function FeatureContent({
  feature,
  searchParams,
}: {
  feature: Feature;
  searchParams?: SearchParams;
}) {
  const params = await searchParams;
  const after = params?.after;
  if (feature === "branches") {
    const result = await readBranches(after);
    return result.kind === "ready" ? (
      <BranchDirectory data={result.data} paged={isBranchCode(after)} />
    ) : (
      <Notice kind={result.kind} feature={feature} />
    );
  }
  if (feature === "reports") {
    const result = await readReport();
    return result.kind === "ready" ? (
      <AccessReport data={result.data} />
    ) : (
      <Notice kind={result.kind} feature={feature} />
    );
  }
  const cursor = isRoleId(after) ? after : undefined;
  const result = await readAudit(cursor);
  return result.kind === "ready" ? (
    <AuditLog data={result.data} after={cursor} />
  ) : (
    <Notice kind={result.kind} feature={feature} />
  );
}

export function FeatureWorkspace({
  feature,
  searchParams,
  showHeader = true,
}: {
  feature: Feature;
  searchParams?: SearchParams;
  showHeader?: boolean;
}) {
  const { title, description } = copy[feature];
  return (
    <section className={styles.workspace}>
      {showHeader && (
        <header>
          <h1>{title}</h1>
          <p>{description}</p>
        </header>
      )}
      <Suspense fallback={<LoadingState phase="workspace" />}>
        <FeatureContent feature={feature} searchParams={searchParams} />
      </Suspense>
    </section>
  );
}
