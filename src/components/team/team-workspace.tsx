"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/shared/button";
import { EmptyState } from "@/components/shared/empty-state";
import { Icon } from "@/components/shared/icon";
import { ListSearch } from "@/components/shared/list-search";
import { PageHeader, PageToolbar } from "@/components/shared/page-header";
import { StatusFilter } from "@/components/shared/status-filter";
import type {
  TeamInvitation,
  TeamMember,
  TeamRead,
} from "@/lib/team/contracts";
import { TeamDialog, type TeamDialogIntent } from "./team-dialog";
import styles from "./team-workspace.module.css";

type Tab = "members" | "invitations";

const memberLabels = {
  ACTIVE: "Active",
  PENDING: "Pending",
  SUSPENDED: "Suspended",
  REVOKED: "Revoked",
} as const;

const invitationLabels = {
  queued: "Queued",
  sent: "Sent",
  delivery_unconfirmed: "Delivery unconfirmed",
  accepted: "Accepted",
  revoked: "Revoked",
  expired: "Expired",
} as const;

const memberFilters = Object.entries(memberLabels).map(([value, label]) => ({
  value,
  label,
}));

const invitationFilters = Object.entries(invitationLabels).map(
  ([value, label]) => ({ value, label }),
);

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Kigali",
});

function teamHref(tab: Tab, after?: string) {
  const params = new URLSearchParams();
  if (tab === "invitations") params.set("tab", tab);
  if (after) params.set("after", after);
  return params.size ? `/team?${params}` : "/team";
}

function Identity({
  name,
  email,
  children,
}: {
  name: string;
  email: string;
  children?: ReactNode;
}) {
  const initials = name
    .trim()
    .split(/\s+/u)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join("")
    .toUpperCase();
  return (
    <div className={styles.identity}>
      <span className={styles.avatar} aria-hidden="true">
        {initials}
      </span>
      <div>
        <strong>{name}</strong>
        {children}
        <span className={styles.email}>{email}</span>
      </div>
    </div>
  );
}

export function TeamWorkspace({
  tab,
  after,
  members,
  invitations,
  invitationAccess,
  signedInEmail,
}: {
  tab: Tab;
  after?: string;
  members: TeamRead<TeamMember> | null;
  invitations: TeamRead<TeamInvitation> | null;
  invitationAccess: TeamRead<TeamInvitation>["kind"];
  signedInEmail: string;
}) {
  const router = useRouter();
  const [search, setSearch] = useState({ tab, term: "" });
  const [filter, setFilter] = useState<{ tab: Tab; value?: string }>({ tab });
  const [dialog, setDialog] = useState<{
    intent: TeamDialogIntent;
    trigger: HTMLElement;
  } | null>(null);
  const canInvite = invitationAccess === "ready";
  const read = tab === "members" ? members : invitations;
  const term = search.tab === tab ? search.term : "";
  const query = term.trim().toLowerCase();
  const status = filter.tab === tab ? filter.value : undefined;
  const filtering = Boolean(query || status);
  const memberPage = members?.kind === "ready" ? members.page : null;
  const invitationPage =
    invitations?.kind === "ready" ? invitations.page : null;
  const matches = (item: TeamMember | TeamInvitation) =>
    (!status || item.status === status) &&
    (item.displayName.toLowerCase().includes(query) ||
      item.email.toLowerCase().includes(query));
  const visibleMembers = memberPage?.items.filter(matches) ?? [];
  const visibleInvitations = invitationPage?.items.filter(matches) ?? [];
  const count = visibleMembers.length + visibleInvitations.length;
  const noun =
    tab === "members"
      ? count === 1
        ? "member"
        : "members"
      : count === 1
        ? "invitation"
        : "invitations";
  const label = tab === "members" ? "Team members" : "Team invitations";
  const next = read?.kind === "ready" ? read.page.next : null;

  function open(intent: TeamDialogIntent, trigger: HTMLElement) {
    setDialog({ intent, trigger });
  }

  return (
    <div className={styles.workspace}>
      <PageHeader
        title="Team"
        description="Manage who can access your organization’s workspace."
        actions={
          canInvite ? (
            <Button
              icon={<Icon name="add" />}
              aria-haspopup="dialog"
              onClick={(event) => open({ kind: "invite" }, event.currentTarget)}
            >
              Invite teammate
            </Button>
          ) : undefined
        }
      />
      {(canInvite ||
        tab === "invitations" ||
        invitationAccess === "unavailable") && (
        <nav className={styles.tabs} aria-label="Team views">
          <Link
            href="/team"
            prefetch={false}
            aria-current={tab === "members" ? "page" : undefined}
          >
            <Icon name="team" /> Members
          </Link>
          <Link
            href={teamHref("invitations")}
            prefetch={false}
            aria-current={tab === "invitations" ? "page" : undefined}
          >
            <Icon name="email" /> Invitations
          </Link>
        </nav>
      )}
      {read?.kind === "ready" ? (
        <section className={styles.panel} aria-label={label}>
          <div className={styles.toolbar}>
            <PageToolbar
              summary={
                <p role="status">
                  {count} {noun}{" "}
                  {filtering ? "matching on this page" : "on this page"}
                </p>
              }
              tools={
                <>
                  <ListSearch
                    label={`Search ${label.toLowerCase()}`}
                    placeholder="Search by name or email…"
                    term={term}
                    onTermChange={(value) => setSearch({ tab, term: value })}
                  />
                  <StatusFilter
                    options={
                      tab === "members" ? memberFilters : invitationFilters
                    }
                    status={status}
                    onChange={(value) => setFilter({ tab, value })}
                  />
                </>
              }
            />
          </div>
          {count === 0 ? (
            <EmptyState
              icon={tab === "members" ? "team" : "email"}
              title={
                filtering
                  ? "No matches on this page"
                  : tab === "members"
                    ? "No team members here"
                    : "No invitations here"
              }
              description={
                filtering
                  ? "Try a different search or status."
                  : tab === "members"
                    ? "Teammates appear here once they join your organization."
                    : "Invitations and their acceptance status will appear here."
              }
            >
              {filtering && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch({ tab, term: "" });
                    setFilter({ tab });
                  }}
                >
                  Clear filters
                </Button>
              )}
            </EmptyState>
          ) : (
            <div
              className={styles.tableScroll}
              tabIndex={0}
              role="region"
              aria-label={label}
            >
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">
                      {tab === "members" ? "Teammate" : "Invitee"}
                    </th>
                    <th scope="col">Status</th>
                    {tab === "invitations" && (
                      <th scope="col">Timeline (Kigali)</th>
                    )}
                    {canInvite && (
                      <th scope="col">
                        <span className={styles.srOnly}>Actions</span>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {visibleMembers.map((member) => (
                    <tr key={member.id}>
                      <th scope="row">
                        <Identity
                          name={member.displayName}
                          email={member.email}
                        >
                          {member.isOwner && (
                            <span className={styles.role}>Owner</span>
                          )}
                        </Identity>
                      </th>
                      <td>
                        <span
                          className={styles.status}
                          data-status={member.status.toLowerCase()}
                        >
                          {memberLabels[member.status]}
                        </span>
                      </td>
                      {canInvite && (
                        <td className={styles.actions}>
                          {!member.isOwner &&
                            member.email.toLowerCase() !==
                              signedInEmail.toLowerCase() &&
                            (member.status === "ACTIVE" ||
                              member.status === "SUSPENDED") && (
                              <Button
                                variant="secondary"
                                size="sm"
                                aria-haspopup="dialog"
                                aria-label={`Manage access for ${member.displayName}`}
                                onClick={(event) =>
                                  open(
                                    { kind: "status", member },
                                    event.currentTarget,
                                  )
                                }
                              >
                                Manage access
                              </Button>
                            )}
                        </td>
                      )}
                    </tr>
                  ))}
                  {visibleInvitations.map((invitation) => (
                    <tr key={invitation.id}>
                      <th scope="row">
                        <Identity
                          name={invitation.displayName}
                          email={invitation.email}
                        />
                      </th>
                      <td>
                        <span
                          className={styles.status}
                          data-status={invitation.status}
                        >
                          {invitationLabels[invitation.status]}
                        </span>
                      </td>
                      <td className={styles.timeline}>
                        {invitation.acceptedAt ? (
                          <>
                            Accepted{" "}
                            <time dateTime={invitation.acceptedAt}>
                              {dateFormat.format(
                                new Date(invitation.acceptedAt),
                              )}
                            </time>
                          </>
                        ) : (
                          invitation.status !== "revoked" && (
                            <>
                              {" "}
                              {invitation.status === "expired"
                                ? "Expired"
                                : "Expires"}{" "}
                              <time dateTime={invitation.expiresAt}>
                                {dateFormat.format(
                                  new Date(invitation.expiresAt),
                                )}
                              </time>
                            </>
                          )
                        )}
                      </td>
                      <td className={styles.actions}>
                        {(invitation.status === "queued" ||
                          invitation.status === "sent" ||
                          invitation.status === "delivery_unconfirmed") && (
                          <Button
                            variant="secondary"
                            size="sm"
                            aria-haspopup="dialog"
                            aria-label={`Revoke invitation for ${invitation.displayName}`}
                            onClick={(event) =>
                              open(
                                { kind: "revoke", invitation },
                                event.currentTarget,
                              )
                            }
                          >
                            Revoke
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {(after || next) && (
            <nav className={styles.pagination} aria-label={`${label} pages`}>
              {after && (
                <Link href={teamHref(tab)} prefetch={false}>
                  First page
                </Link>
              )}
              {next && (
                <Link href={teamHref(tab, next)} prefetch={false}>
                  Next page <Icon name="arrow-right" />
                </Link>
              )}
            </nav>
          )}
        </section>
      ) : (
        <EmptyState
          icon={read?.kind === "denied" ? "lock" : "warning"}
          title={
            read?.kind === "denied"
              ? "Team access is restricted"
              : "Team information is unavailable"
          }
          description={
            read?.kind === "denied"
              ? "Ask your organization owner for access to this view."
              : "Try loading this view again."
          }
        >
          {read?.kind !== "denied" && (
            <Button variant="secondary" onClick={() => router.refresh()}>
              Try again
            </Button>
          )}
        </EmptyState>
      )}
      {dialog && (
        <TeamDialog
          intent={dialog.intent}
          returnFocus={dialog.trigger}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
