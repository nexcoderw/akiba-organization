import Form from "next/form";
import Link from "next/link";
import { Button } from "@/components/shared/button";
import { EmptyState } from "@/components/shared/empty-state";
import { Input } from "@/components/shared/input";
import { Select } from "@/components/shared/select";
import { readBusinessActivity } from "@/lib/catalog/catalog.server";
import { auditActions, isAuditAction, isText } from "@/lib/catalog/contracts";
import { isRoleId } from "@/lib/roles/contracts";
import styles from "./business-activity.module.css";

const actions = Object.entries(auditActions).map(([value, label]) => ({
  value,
  label,
}));

const fieldLabels: Readonly<Record<string, string>> = {
  name: "Name",
  kind: "Type",
  sku: "SKU",
  unit: "Unit",
  price: "Selling price",
  currency: "Currency",
  status: "Status",
  quantity: "Quantity",
  reason: "Reason",
  movement: "Movement ID",
  source: "Source branch",
  destination: "Destination branch",
  sourceBalance: "Source balance",
  destinationBalance: "Destination balance",
  expiry: "Expiry date",
  branch: "Branch",
  lowStockThreshold: "Low-stock threshold",
};

const dateTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Kigali",
});

function calendarDay(value: unknown): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/u.test(value))
    return "";
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value)
    ? value
    : "";
}

export async function BusinessActivity({
  params,
}: {
  params: Record<string, string | string[] | undefined>;
}) {
  const query = new URLSearchParams();
  const q = isText(params.q, 80) ? params.q.trim() : "";
  const action = isAuditAction(params.action) ? params.action : "";
  const from = calendarDay(params.from);
  const to = calendarDay(params.to);
  const invalidRange = Boolean(from && to && from > to);
  const after = isRoleId(params.after) ? params.after : null;
  if (q) query.set("q", q);
  if (action) query.set("action", action);
  if (from && !invalidRange) query.set("from", from);
  if (to && !invalidRange) query.set("to", to);
  if (after) query.set("after", after);
  const result = invalidRange ? null : await readBusinessActivity(query);
  if (result && result.kind !== "ready") {
    return (
      <EmptyState
        icon="audit"
        title="Business activity unavailable"
        description={
          result.kind === "denied"
            ? "Ask your organization owner for access to business activity."
            : "Try loading this page again."
        }
      />
    );
  }

  query.set("view", "business");
  query.delete("after");
  const firstHref = `/audit-logs?${query}`;
  if (result?.next) query.set("after", result.next);

  return (
    <section className={styles.activity} aria-label="Business activity">
      <Form action="/audit-logs" prefetch={false} className={styles.filters}>
        <input type="hidden" name="view" value="business" />
        <Input
          id="business-search"
          type="search"
          name="q"
          label="Search"
          placeholder="Item or actor name"
          maxLength={80}
          defaultValue={q}
        />
        <Select
          id="business-action"
          name="action"
          label="Action"
          defaultValue={action}
          placeholder="All actions"
          options={actions}
        />
        <label className={styles.dateField}>
          From (Kigali)
          <input type="date" name="from" defaultValue={from} />
        </label>
        <label className={styles.dateField}>
          Through (Kigali)
          <input type="date" name="to" defaultValue={to} />
        </label>
        <Button size="sm" variant="secondary" type="submit">
          Apply filters
        </Button>
      </Form>
      {!result ? (
        <p role="status">Choose an end date on or after the start date.</p>
      ) : result.items.length ? (
        <ol className={styles.events} role="list">
          {result.items.map((event) => (
            <li className={styles.event} key={event.id}>
              <div className={styles.summary}>
                <div>
                  <h3>{event.resourceName}</h3>
                  <p>
                    {isAuditAction(event.action)
                      ? auditActions[event.action]
                      : event.action.replaceAll("_", " ")}{" "}
                    · {event.actorName}
                  </p>
                </div>
                <time dateTime={event.occurredAt}>
                  {dateTime.format(new Date(event.occurredAt))} Kigali
                </time>
              </div>
              {event.changes.length > 0 && (
                <details>
                  <summary>View changes</summary>
                  <dl className={styles.changes}>
                    <div>
                      <dt>Actor membership</dt>
                      <dd>{event.actorMembershipId}</dd>
                    </div>
                    {event.changes.map(({ field, before, after }) => (
                      <div key={field}>
                        <dt>
                          {Object.hasOwn(fieldLabels, field)
                            ? fieldLabels[field]
                            : field}
                        </dt>
                        <dd>
                          {before ?? "—"} <span aria-label="changed to">→</span>{" "}
                          {after ?? "—"}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </details>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <EmptyState
          icon="audit"
          title="No matching activity"
          description="Catalog changes will appear here after they are saved."
        />
      )}
      {result && (after || result.next) && (
        <nav className={styles.pagination} aria-label="Business activity pages">
          {after && (
            <Link href={firstHref} prefetch={false}>
              First page
            </Link>
          )}
          {result.next && (
            <Link href={`/audit-logs?${query}`} prefetch={false}>
              Next page
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
