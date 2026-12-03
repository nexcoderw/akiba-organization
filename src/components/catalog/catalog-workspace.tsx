import Form from "next/form";
import Link from "next/link";
import { Button } from "@/components/shared/button";
import { EmptyState } from "@/components/shared/empty-state";
import { Input } from "@/components/shared/input";
import { PageHeader, PageToolbar } from "@/components/shared/page-header";
import { Select } from "@/components/shared/select";
import { readCatalog } from "@/lib/catalog/catalog.server";
import { catalogHref, isKind, isText } from "@/lib/catalog/contracts";
import { inventoryHref } from "@/lib/inventory/contracts";
import { isRoleId } from "@/lib/roles/contracts";
import { CatalogEditor } from "./catalog-editor";
import styles from "./catalog-workspace.module.css";

const kindOptions = [
  { value: "product", label: "Products" },
  { value: "service", label: "Services" },
];
const statusOptions = [
  { value: "active", label: "Active" },
  { value: "archived", label: "Archived" },
  { value: "all", label: "All statuses" },
];

export async function CatalogWorkspace({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const q = isText(params.q, 80) ? params.q.trim() : "";
  const kind = isKind(params.kind) ? params.kind : "";
  const status =
    params.status === "archived" || params.status === "all"
      ? params.status
      : "active";
  const after = isRoleId(params.after) ? params.after : null;
  const filters = new URLSearchParams();
  if (q) filters.set("q", q);
  if (kind) filters.set("kind", kind);
  if (status !== "active") filters.set("status", status);
  const query = new URLSearchParams(filters);
  if (after) query.set("after", after);
  const result = await readCatalog(query);
  const firstHref = filters.size ? `${catalogHref}?${filters}` : catalogHref;

  return (
    <div className={styles.workspace}>
      <PageHeader
        title="Products & services"
        description="Manage the items your organization sells."
        actions={
          result.kind === "ready" && result.canManage ? (
            <CatalogEditor action="create" />
          ) : undefined
        }
      />
      {result.kind !== "ready" ? (
        <EmptyState
          icon="products"
          title="Catalog unavailable"
          description={
            result.kind === "denied"
              ? "Ask your organization owner for catalog access."
              : "Try loading the catalog again."
          }
        />
      ) : (
        <>
          <PageToolbar
            summary={<p>{result.items.length} items on this page</p>}
            tools={
              <Form
                action={catalogHref}
                prefetch={false}
                className={styles.filters}
              >
                <Input
                  id="catalog-search"
                  name="q"
                  label="Search"
                  placeholder="Name or SKU"
                  maxLength={80}
                  defaultValue={q}
                  type="search"
                />
                <Select
                  id="catalog-kind"
                  name="kind"
                  label="Type"
                  placeholder="All types"
                  options={kindOptions}
                  defaultValue={kind}
                />
                <Select
                  id="catalog-status"
                  name="status"
                  label="Status"
                  options={statusOptions}
                  defaultValue={status}
                  required
                />
                <Button type="submit" size="sm" variant="secondary">
                  Apply filters
                </Button>
              </Form>
            }
          />
          {result.items.length ? (
            <div
              className={styles.table}
              tabIndex={0}
              role="region"
              aria-label="Catalog items"
            >
              <table>
                <thead>
                  <tr>
                    <th scope="col">Item</th>
                    <th scope="col">Type</th>
                    <th scope="col">Unit</th>
                    <th scope="col">Price</th>
                    <th scope="col">Status</th>
                    <th scope="col">Inventory</th>
                    {result.canManage && <th scope="col">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {result.items.map((item) => (
                    <tr key={item.id}>
                      <th scope="row">
                        {item.name}
                        {item.sku && <small>{item.sku}</small>}
                      </th>
                      <td>{item.kind === "product" ? "Product" : "Service"}</td>
                      <td>{item.unit}</td>
                      <td className={styles.price}>
                        {item.currency} {item.price}
                      </td>
                      <td>{item.archivedAt ? "Archived" : "Active"}</td>
                      <td>
                        {item.kind === "product" && (
                          <Link
                            href={`${inventoryHref}?product=${item.id}`}
                            aria-label={`View stock for ${item.name}`}
                            prefetch={false}
                          >
                            View stock
                          </Link>
                        )}
                      </td>
                      {result.canManage && (
                        <td>
                          {!item.archivedAt && (
                            <div className={styles.rowActions}>
                              <CatalogEditor action="edit" item={item} />
                              <CatalogEditor action="archive" item={item} />
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon="products"
              title="No items on this page"
              description={
                filters.size
                  ? "Try a different search or clear the filters."
                  : "Add a product or service to start your catalog."
              }
            >
              {filters.size > 0 && (
                <Link href={catalogHref} prefetch={false}>
                  Clear filters
                </Link>
              )}
            </EmptyState>
          )}
          {(after || result.next) && (
            <nav className={styles.pagination} aria-label="Catalog pages">
              {after && (
                <Link href={firstHref} prefetch={false}>
                  First page
                </Link>
              )}
              {result.next && (
                <Link
                  href={`${catalogHref}?${new URLSearchParams([...filters, ["after", result.next]])}`}
                  prefetch={false}
                >
                  Next page
                </Link>
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
