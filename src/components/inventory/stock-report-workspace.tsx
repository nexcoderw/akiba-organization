import Form from "next/form";
import Link from "next/link";
import { Button } from "@/components/shared/button";
import { EmptyState } from "@/components/shared/empty-state";
import { Input } from "@/components/shared/input";
import { PageHeader } from "@/components/shared/page-header";
import { inventoryHref, isStockDate } from "@/lib/inventory/contracts";
import {
  readStockReconciliation,
  readStockReport,
} from "@/lib/inventory/reports.server";
import styles from "./stock-report-workspace.module.css";

const day = 86_400_000;
const clock = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Kigali",
});

type Query = Record<string, string | string[] | undefined>;
type ReportView = "report" | "reconciliation";
type NoticeKind =
  "locked" | "denied" | "missing" | "invalid" | "limited" | "unavailable";

function Notice({ kind }: { kind: NoticeKind }) {
  const notices = {
    locked: [
      "Advanced reports is required",
      "Ask your platform administrator about adding Advanced reports to your plan.",
    ],
    denied: [
      "Access is restricted",
      "Ask your organization owner for access to this inventory view.",
    ],
    missing: [
      "Product or branch unavailable",
      "Return to inventory and choose a branch for this product.",
    ],
    invalid: [
      "Check the selected filters",
      "Choose a valid branch and, for reports, a date range of up to 90 days.",
    ],
    limited: ["Too many requests", "Wait a moment before trying again."],
    unavailable: [
      "Inventory data is unavailable",
      "Refresh the page to try again.",
    ],
  } as const;
  const [title, description] = notices[kind];
  return (
    <EmptyState icon="inventory" title={title} description={description} />
  );
}

export async function StockReportWorkspace({
  productId,
  branch,
  params,
  view,
}: {
  productId: string;
  branch: string;
  params: Query;
  view: ReportView;
}) {
  const filters = new URLSearchParams({ product: productId, branch });
  const reportHref = `${inventoryHref}?${filters}&view=report`;
  const reconcileHref = `${inventoryHref}?${filters}&view=reconciliation`;
  return (
    <div className={styles.workspace}>
      <Link href={`${inventoryHref}?product=${productId}`} prefetch={false}>
        Back to product stock
      </Link>
      <PageHeader
        title={view === "report" ? "Stock report" : "Stock reconciliation"}
        description={
          view === "report"
            ? "Review receipts, issues, transfers, and waste over a date range."
            : "Compare recorded quantities and expiry lots with the movement ledger."
        }
      />
      <nav className={styles.tabs} aria-label="Stock analysis views">
        <Link
          href={reportHref}
          prefetch={false}
          aria-current={view === "report" ? "page" : undefined}
        >
          Movement report
        </Link>
        <Link
          href={reconcileHref}
          prefetch={false}
          aria-current={view === "reconciliation" ? "page" : undefined}
        >
          Reconciliation
        </Link>
      </nav>
      {view === "report" ? (
        <MovementReport productId={productId} branch={branch} params={params} />
      ) : (
        <Reconciliation
          productId={productId}
          branch={branch}
          params={params}
          href={reconcileHref}
        />
      )}
    </div>
  );
}

async function MovementReport({
  productId,
  branch,
  params,
}: {
  productId: string;
  branch: string;
  params: Query;
}) {
  const kigaliNow = Date.now() + 2 * 60 * 60 * 1000;
  const from =
    params.from === undefined
      ? new Date(kigaliNow - 29 * day).toISOString().slice(0, 10)
      : params.from;
  const to =
    params.to === undefined
      ? new Date(kigaliNow).toISOString().slice(0, 10)
      : params.to;
  const result =
    isStockDate(from) && isStockDate(to)
      ? await readStockReport(
          productId,
          new URLSearchParams({ branch, from, to }),
        )
      : ({ kind: "invalid" } as const);

  return (
    <>
      <Form action={inventoryHref} prefetch={false} className={styles.filters}>
        <input type="hidden" name="view" value="report" />
        <input type="hidden" name="product" value={productId} />
        <input type="hidden" name="branch" value={branch} />
        <Input
          id="stock-report-from"
          name="from"
          type="date"
          label="From (Kigali)"
          defaultValue={isStockDate(from) ? from : ""}
          required
        />
        <Input
          id="stock-report-to"
          name="to"
          type="date"
          label="Through (Kigali)"
          defaultValue={isStockDate(to) ? to : ""}
          required
        />
        <Button type="submit" variant="secondary">
          Run report
        </Button>
      </Form>
      {result.kind === "ready" ? (
        <section className={styles.panel} aria-labelledby="stock-report-branch">
          <h2 id="stock-report-branch">
            {result.data.productName} · {result.data.branchName}
          </h2>
          <p className={styles.note}>
            {result.data.from} to {result.data.to} · {result.data.movementCount}{" "}
            movements. Snapshot at{" "}
            {clock.format(new Date(result.data.checkedAt))} Kigali time.
          </p>
          <dl className={styles.totals}>
            {(
              [
                ["Received", result.data.received],
                ["Issued", result.data.issued],
                ["Transferred in", result.data.transferredIn],
                ["Transferred out", result.data.transferredOut],
                ["Wasted", result.data.wasted],
                ["Net change", result.data.netChange],
              ] as const
            ).map(([label, amount]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  {amount} <small>{result.data.unit}</small>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ) : (
        <Notice kind={result.kind} />
      )}
    </>
  );
}

async function Reconciliation({
  productId,
  branch,
  params,
  href,
}: {
  productId: string;
  branch: string;
  params: Query;
  href: string;
}) {
  const after = isStockDate(params.after) ? params.after : "";
  const query = new URLSearchParams({ branch });
  if (after) query.set("after", after);
  const result = await readStockReconciliation(productId, query);
  if (result.kind !== "ready") return <Notice kind={result.kind} />;
  const data = result.data;

  return (
    <section
      className={styles.panel}
      aria-labelledby="stock-reconciliation-branch"
    >
      <h2 id="stock-reconciliation-branch">
        {data.productName} · {data.branchName}
      </h2>
      <p className={styles.note}>
        Checked {clock.format(new Date(data.checkedAt))} Kigali time. Quantities
        in {data.unit}.
      </p>
      <p className={styles.status} data-mismatch={!data.consistent}>
        {data.consistent ? "Balances match the ledger" : "Differences found"}
      </p>
      {data.invalidDatedBalance && (
        <p>
          The dated totals or allocations are inconsistent with the overall
          balance.
        </p>
      )}
      <div
        className={styles.table}
        role="region"
        aria-label="Ledger and recorded totals"
        tabIndex={0}
      >
        <table>
          <thead>
            <tr>
              <th scope="col">Balance</th>
              <th scope="col">Expected from ledger</th>
              <th scope="col">Recorded</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">On hand</th>
              <td>{data.expected}</td>
              <td>{data.recorded}</td>
            </tr>
            <tr>
              <th scope="row">Dated stock</th>
              <td>{data.expectedDated}</td>
              <td>{data.recordedDated}</td>
            </tr>
          </tbody>
        </table>
      </div>
      {data.lotMismatchCount !== "0" && (
        <>
          <h3>Expiry lot differences</h3>
          <p className={styles.note}>
            {data.lotMismatchCount} expiry dates differ in this snapshot.
          </p>
          {data.differences.length > 0 ? (
            <div
              className={styles.table}
              role="region"
              aria-label="Expiry lot differences"
              tabIndex={0}
            >
              <table>
                <thead>
                  <tr>
                    <th scope="col">Expiry date</th>
                    <th scope="col">Expected</th>
                    <th scope="col">Recorded</th>
                  </tr>
                </thead>
                <tbody>
                  {data.differences.map((lot) => (
                    <tr key={lot.expiresOn}>
                      <th scope="row">
                        <time dateTime={lot.expiresOn}>{lot.expiresOn}</time>
                      </th>
                      <td>{lot.expected}</td>
                      <td>{lot.recorded}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No differences on this page.</p>
          )}
        </>
      )}
      {(after || data.next) && (
        <nav className={styles.tabs} aria-label="Expiry difference pages">
          {after && (
            <Link href={href} prefetch={false}>
              First page
            </Link>
          )}
          {data.next && (
            <Link href={`${href}&after=${data.next}`} prefetch={false}>
              Next page
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
