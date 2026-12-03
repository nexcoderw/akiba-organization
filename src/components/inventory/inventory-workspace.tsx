import Form from "next/form";
import Link from "next/link";
import { Button } from "@/components/shared/button";
import { EmptyState } from "@/components/shared/empty-state";
import { Input } from "@/components/shared/input";
import { PageHeader } from "@/components/shared/page-header";
import {
  inventoryHref,
  isBranchCode,
  isStockDate,
  operationId,
  stockKinds,
} from "@/lib/inventory/contracts";
import { readStock, readStockProducts } from "@/lib/inventory/inventory.server";
import { isText } from "@/lib/catalog/contracts";
import { StockAlerts } from "./stock-alerts";
import { StockMovementDialog } from "./stock-movement-dialog";
import { StockReportWorkspace } from "./stock-report-workspace";
import { StockThresholdDialog } from "./stock-threshold-dialog";
import styles from "./inventory-workspace.module.css";

const clock = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Kigali",
});

type Params = Record<string, string | string[] | undefined>;

function cursor(value: unknown) {
  return typeof value === "string" && operationId.test(value) ? value : "";
}

function href(query: URLSearchParams, name: string, value: string) {
  const next = new URLSearchParams(query);
  if (value) next.set(name, value);
  else next.delete(name);
  return next.size ? `${inventoryHref}?${next}` : inventoryHref;
}

export async function InventoryWorkspace({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const params = await searchParams;
  if (params.view === "alerts")
    return (
      <StockAlerts
        afterProduct={params.afterProduct}
        afterBranch={params.afterBranch}
      />
    );
  const productId = cursor(params.product);
  if (
    productId &&
    isBranchCode(params.branch) &&
    (params.view === "report" || params.view === "reconciliation")
  )
    return (
      <StockReportWorkspace
        productId={productId}
        branch={params.branch}
        view={params.view}
        params={params}
      />
    );
  if (productId) return <ProductStock productId={productId} params={params} />;

  const q = isText(params.q, 80) ? params.q.trim() : "";
  const after = cursor(params.after);
  const query = new URLSearchParams();
  if (q) query.set("q", q);
  if (after) query.set("after", after);
  const list = await readStockProducts(query);

  return (
    <div className={styles.workspace}>
      <PageHeader
        title="Inventory"
        description="Check branch balances and record stock movements."
        actions={
          list.kind === "ready" ? (
            <Link href={`${inventoryHref}?view=alerts`} prefetch={false}>
              Stock alerts
            </Link>
          ) : undefined
        }
      />
      {list.kind === "ready" ? (
        <>
          <Form
            action={inventoryHref}
            prefetch={false}
            className={styles.search}
          >
            <Input
              id="stock-search"
              type="search"
              name="q"
              label="Product"
              defaultValue={q}
              placeholder="Name or SKU"
              maxLength={80}
            />
            <Button type="submit" variant="secondary">
              Search
            </Button>
          </Form>
          {list.items.length > 0 ? (
            <ul className={styles.products} role="list">
              {list.items.map((product) => (
                <li key={product.id}>
                  <Link
                    href={`${inventoryHref}?product=${product.id}`}
                    prefetch={false}
                  >
                    <strong>{product.name}</strong>
                    {product.sku && <small>{product.sku}</small>}
                    <span>{product.unit}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon="inventory"
              title="No products found"
              description={
                q
                  ? "Try a different name or SKU."
                  : "Add a product in Products & services to start tracking stock."
              }
            />
          )}
          {(after || list.next) && (
            <nav aria-label="Product pages" className={styles.links}>
              {after && <Link href={href(query, "after", "")}>First page</Link>}
              {list.next && (
                <Link href={href(query, "after", list.next)}>Next page</Link>
              )}
            </nav>
          )}
        </>
      ) : (
        <EmptyState
          icon="inventory"
          title="Inventory unavailable"
          description={
            list.kind === "denied"
              ? "Ask your organization owner for inventory access."
              : "Try loading inventory again."
          }
        />
      )}
    </div>
  );
}

async function ProductStock({
  productId,
  params,
}: {
  productId: string;
  params: Params;
}) {
  const after = cursor(params.after);
  const branchAfter = isBranchCode(params.branchAfter)
    ? params.branchAfter
    : "";
  const query = new URLSearchParams();
  const lotBranch = isBranchCode(params.lotBranch) ? params.lotBranch : "";
  const lotAfter =
    lotBranch && isStockDate(params.lotAfter) ? params.lotAfter : "";
  if (after) query.set("after", after);
  if (branchAfter) query.set("branchAfter", branchAfter);
  if (lotBranch) query.set("lotBranch", lotBranch);
  if (lotAfter) query.set("lotAfter", lotAfter);
  const result = await readStock(productId, query);
  query.set("product", productId);

  return (
    <div className={styles.workspace}>
      <Link href={inventoryHref}>Back to inventory</Link>
      {result.kind !== "ready" ? (
        <EmptyState
          icon="inventory"
          title="Product stock unavailable"
          description={
            result.kind === "denied"
              ? "Ask your organization owner for inventory access."
              : "Return to inventory to find the product or try again."
          }
        />
      ) : (
        <>
          <PageHeader
            title={result.name}
            description={`Stock quantities in ${result.unit}.`}
            actions={
              result.canPost ? (
                <StockMovementDialog
                  productId={productId}
                  unit={result.unit}
                  branches={result.locations.filter((branch) => branch.active)}
                />
              ) : undefined
            }
          />
          <section className={styles.section} aria-labelledby="stock-balances">
            <h2 id="stock-balances">Branch balances</h2>
            {result.locations.length > 0 ? (
              <div
                className={styles.table}
                role="region"
                aria-label="Branch balances"
                tabIndex={0}
              >
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Branch</th>
                      <th scope="col">Code</th>
                      <th scope="col">On hand</th>
                      <th scope="col">Usable</th>
                      <th scope="col">Expiry</th>
                      <th scope="col">Low-stock threshold</th>
                      <th scope="col">Analysis</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.locations.map((branch) => (
                      <tr key={branch.code}>
                        <th scope="row">
                          {branch.name}
                          {!branch.active && <small>Archived</small>}
                        </th>
                        <td>{branch.code}</td>
                        <td className={styles.quantity}>{branch.quantity}</td>
                        <td className={styles.quantity}>
                          {branch.usable}
                          {branch.lowStock && <small>Low stock</small>}
                        </td>
                        <td>
                          {/[^0.]/u.test(branch.expired) && (
                            <small>{branch.expired} expired</small>
                          )}
                          {/[^0.]/u.test(branch.expiring) && (
                            <small>{branch.expiring} due within 30 days</small>
                          )}
                          <Link
                            href={`${inventoryHref}?${new URLSearchParams({ product: productId, lotBranch: branch.code })}#stock-expiry`}
                            aria-label={`View expiry lots at ${branch.name}`}
                            prefetch={false}
                          >
                            View lots
                          </Link>
                        </td>
                        <td>
                          {branch.threshold ?? "—"}
                          {result.canPost && branch.active && (
                            <StockThresholdDialog
                              productId={productId}
                              branch={branch}
                              unit={result.unit}
                            />
                          )}
                        </td>
                        <td>
                          <div className={styles.analysisLinks}>
                            <Link
                              href={`${inventoryHref}?${new URLSearchParams({ product: productId, branch: branch.code, view: "report" })}`}
                              aria-label={`Movement report for ${branch.name}`}
                              prefetch={false}
                            >
                              Report
                            </Link>
                            <Link
                              href={`${inventoryHref}?${new URLSearchParams({ product: productId, branch: branch.code, view: "reconciliation" })}`}
                              aria-label={`Reconcile stock at ${branch.name}`}
                              prefetch={false}
                            >
                              Reconcile
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>
                {branchAfter
                  ? "No branches on this page."
                  : "Create an active branch before posting stock."}
              </p>
            )}
            {(branchAfter || result.nextBranch) && (
              <nav aria-label="Branch pages" className={styles.links}>
                {branchAfter && (
                  <Link href={href(query, "branchAfter", "")}>First page</Link>
                )}
                {result.nextBranch && (
                  <Link href={href(query, "branchAfter", result.nextBranch)}>
                    Next page
                  </Link>
                )}
              </nav>
            )}
          </section>
          {lotBranch && (
            <section className={styles.section} aria-labelledby="stock-expiry">
              <h2 id="stock-expiry">Expiry lots · {lotBranch}</h2>
              {result.lots.length ? (
                <div
                  className={styles.table}
                  role="region"
                  aria-label="Expiry lots"
                  tabIndex={0}
                >
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Expiry date</th>
                        <th scope="col">On hand ({result.unit})</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.lots.map((lot) => (
                        <tr key={lot.expiresOn}>
                          <th scope="row">
                            <time dateTime={lot.expiresOn}>
                              {lot.expiresOn}
                            </time>
                          </th>
                          <td className={styles.quantity}>{lot.quantity}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p>No dated stock on this page.</p>
              )}
              {(lotAfter || result.nextLot) && (
                <nav className={styles.links} aria-label="Expiry lot pages">
                  {lotAfter && (
                    <Link href={`${href(query, "lotAfter", "")}#stock-expiry`}>
                      First page
                    </Link>
                  )}
                  {result.nextLot && (
                    <Link
                      href={`${href(query, "lotAfter", result.nextLot)}#stock-expiry`}
                    >
                      Next page
                    </Link>
                  )}
                </nav>
              )}
            </section>
          )}
          <section className={styles.section} aria-labelledby="stock-history">
            <div className={styles.sectionHeader}>
              <h2 id="stock-history">Movement history</h2>
              <Link
                href={`/audit-logs?view=business&q=${encodeURIComponent(result.name.slice(0, 80))}`}
              >
                View audit activity
              </Link>
            </div>
            {result.movements.items.length > 0 ? (
              <div
                className={styles.table}
                role="region"
                aria-label="Movement history"
                tabIndex={0}
              >
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Movement</th>
                      <th scope="col">From</th>
                      <th scope="col">To</th>
                      <th scope="col">Quantity</th>
                      <th scope="col">Reason</th>
                      <th scope="col">Recorded by</th>
                      <th scope="col">Kigali time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.movements.items.map((movement) => (
                      <tr key={movement.id}>
                        <th scope="row">
                          {stockKinds[movement.kind]}
                          <small>{movement.id}</small>
                        </th>
                        <td>{movement.source ?? "—"}</td>
                        <td>{movement.destination ?? "—"}</td>
                        <td className={styles.quantity}>
                          {movement.quantity}
                          {movement.earliestExpiry && (
                            <small>
                              {movement.datedQuantity} dated · earliest{" "}
                              {movement.earliestExpiry}
                            </small>
                          )}
                        </td>
                        <td>{movement.reason}</td>
                        <td>{movement.actorName}</td>
                        <td>
                          <time dateTime={movement.occurredAt}>
                            {clock.format(new Date(movement.occurredAt))}
                          </time>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>
                {after
                  ? "No movements on this page."
                  : "No stock movements recorded for this product yet."}
              </p>
            )}
            {(after || result.movements.next) && (
              <nav aria-label="Movement pages" className={styles.links}>
                {after && (
                  <Link href={href(query, "after", "")}>First page</Link>
                )}
                {result.movements.next && (
                  <Link href={href(query, "after", result.movements.next)}>
                    Next page
                  </Link>
                )}
              </nav>
            )}
          </section>
        </>
      )}
    </div>
  );
}
