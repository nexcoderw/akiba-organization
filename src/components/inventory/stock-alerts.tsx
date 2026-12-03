import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { inventoryHref, operationId } from "@/lib/inventory/contracts";
import { readStockAlerts } from "@/lib/inventory/inventory.server";
import styles from "./stock-alerts.module.css";

const alertsHref = `${inventoryHref}?view=alerts`;

function cursor(value: unknown) {
  return typeof value === "string" && operationId.test(value) ? value : "";
}

export async function StockAlerts({
  afterProduct,
  afterBranch,
}: {
  afterProduct: unknown;
  afterBranch: unknown;
}) {
  const productId = cursor(afterProduct);
  const branchId = cursor(afterBranch);
  const query = new URLSearchParams();
  if (productId && branchId) {
    query.set("afterProduct", productId);
    query.set("afterBranch", branchId);
  }
  const result = await readStockAlerts(query);
  const last =
    result.kind === "ready" && result.hasMore ? result.items.at(-1) : undefined;

  return (
    <div className={styles.workspace}>
      <Link href={inventoryHref} prefetch={false}>
        Back to inventory
      </Link>
      <PageHeader
        title="Stock alerts"
        description="Review low usable stock, expired quantities, and lots expiring in the next 30 days."
      />
      {result.kind === "ready" ? (
        <>
          {result.items.length > 0 ? (
            <ul className={styles.alerts} role="list">
              {result.items.map((item) => {
                const params = new URLSearchParams({
                  product: item.productId,
                  lotBranch: item.code,
                });
                return (
                  <li key={`${item.productId}:${item.branchId}`}>
                    <Link href={`${inventoryHref}?${params}`} prefetch={false}>
                      <strong>{item.productName}</strong>
                      <span>
                        {item.name} · {item.code}
                      </span>
                      {item.lowStock && (
                        <p>
                          Low stock · {item.usable} {item.unit} usable ·
                          threshold {item.threshold}
                        </p>
                      )}
                      {/[^0.]/u.test(item.expired) && (
                        <p>
                          Expired · {item.expired} {item.unit}
                        </p>
                      )}
                      {/[^0.]/u.test(item.expiring) && (
                        <p>
                          Expires within 30 days · {item.expiring} {item.unit}
                        </p>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState
              icon="inventory"
              title="No stock alerts on this page"
              description="Low stock and expiry alerts appear here when a branch requires attention."
            />
          )}
          {(query.size > 0 || last) && (
            <nav aria-label="Alert pages" className={styles.links}>
              {query.size > 0 && (
                <Link href={alertsHref} prefetch={false}>
                  First page
                </Link>
              )}
              {last && (
                <Link
                  href={`${alertsHref}&afterProduct=${last.productId}&afterBranch=${last.branchId}`}
                  prefetch={false}
                >
                  Next page
                </Link>
              )}
            </nav>
          )}
        </>
      ) : (
        <EmptyState
          icon="inventory"
          title="Stock alerts unavailable"
          description={
            result.kind === "denied"
              ? "Ask your organization owner for inventory access."
              : "Try loading stock alerts again."
          }
        />
      )}
    </div>
  );
}
