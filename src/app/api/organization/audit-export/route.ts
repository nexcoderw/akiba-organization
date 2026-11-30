import {
  readAudit,
  type AuditEvent,
} from "@/lib/plan-features/features.server";
import { isRoleId } from "@/lib/roles/contracts";

const columns = [
  "event_id",
  "occurred_at_utc",
  "action",
  "actor_membership_id",
  "target_membership_id",
  "target_role_id",
  "target_branch_id",
] as const;

function row(event: AuditEvent): string {
  // Source cells are validated UUIDs, an action identifier, or a normalized UTC timestamp.
  return [
    event.id,
    new Date(event.occurredAt).toISOString(),
    event.action,
    event.actorMembershipId,
    event.targetMembershipId,
    event.targetRoleId,
    event.targetBranchId,
  ].join(",");
}

function error(status: number, message: string) {
  return new Response(message, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return error(403, "Open audit logs in the organization portal to export.");
  }
  const cursors = new URL(request.url).searchParams.getAll("after");
  const [after] = cursors;
  if (cursors.length > 1 || (after !== undefined && !isRoleId(after))) {
    return error(400, "The audit page could not be identified.");
  }

  const result = await readAudit(after);
  if (result.kind !== "ready") {
    if (result.kind === "signed-out") {
      return error(401, "Sign in again to export audit logs.");
    }
    if (result.kind === "not-found") {
      return error(404, "This audit page is no longer available.");
    }
    if (result.kind === "denied" || result.kind === "locked") {
      return error(403, "Your role or plan does not allow audit log exports.");
    }
    return error(503, "Audit export is temporarily unavailable.");
  }
  const csv = [columns.join(","), ...result.data.events.map(row)].join("\r\n");
  return new Response(csv + "\r\n", {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": 'attachment; filename="akiba-audit-log.csv"',
      "Content-Type": "text/csv; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
