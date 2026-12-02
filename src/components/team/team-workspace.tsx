"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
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
import {
  invitationLabels,
  memberLabels,
  TeamInvitationCard,
  TeamMemberCard,
} from "./team-member-card";
import {
  TeamMemberDialog,
  type TeamMemberDialogIntent,
} from "./team-member-dialog";
import styles from "./team-workspace.module.css";

type Tab = "members" | "invitations";

const memberFilters = Object.entries(memberLabels).map(([value, label]) => ({
  value,
  label,
}));

const invitationFilters = Object.entries(invitationLabels).map(
  ([value, label]) => ({ value, label }),
);

function teamHref(tab: Tab, after?: string) {
  const params = new URLSearchParams();
  if (tab === "invitations") params.set("tab", tab);
  if (after) params.set("after", after);
  return params.size ? `/team?${params}` : "/team";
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
  const summary = useRef<HTMLParagraphElement>(null);
  const [search, setSearch] = useState({ tab, term: "" });
  const [filter, setFilter] = useState<{ tab: Tab; value?: string }>({ tab });
  const [dialog, setDialog] = useState<{
    intent: TeamDialogIntent | TeamMemberDialogIntent;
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

  function open(
    intent: TeamDialogIntent | TeamMemberDialogIntent,
    trigger: HTMLElement,
  ) {
    setDialog({ intent, trigger });
  }

  function closeDialog() {
    const trigger = dialog?.trigger;
    setDialog(null);
    requestAnimationFrame(() => {
      if (trigger && !trigger.isConnected) summary.current?.focus();
    });
  }

  return (
    <div className={styles.workspace}>
      <PageHeader
        title={label}
        description={
          tab === "members"
            ? "Manage employees and their access to the organization portal."
            : "Send invitations and track who has joined your organization."
        }
        actions={
          canInvite ? (
            <Button
              icon={<Icon name="add" />}
              aria-haspopup="dialog"
              onClick={(event) =>
                open(
                  { kind: tab === "members" ? "add" : "invite" },
                  event.currentTarget,
                )
              }
            >
              {tab === "members" ? "Add member" : "Invite teammate"}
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
        <section className={styles.registry} aria-label={label}>
          <PageToolbar
            summary={
              <p ref={summary} role="status" tabIndex={-1}>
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
                    ? "Add an employee to the roster or invite a teammate to the portal."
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
          ) : tab === "members" ? (
            <ul className={styles.grid} role="list">
              {visibleMembers.map((member) => {
                const directoryOnly = member.status === "DIRECTORY_ONLY";
                const isCurrentMember =
                  !directoryOnly &&
                  member.email.toLowerCase() === signedInEmail.toLowerCase();
                const canManage =
                  canInvite &&
                  !member.isOwner &&
                  !isCurrentMember &&
                  (directoryOnly ||
                    member.status === "ACTIVE" ||
                    member.status === "SUSPENDED");
                return (
                  <li key={member.id}>
                    <TeamMemberCard
                      member={member}
                      isCurrentMember={isCurrentMember}
                      onDetails={(trigger) =>
                        open({ kind: "member-details", member }, trigger)
                      }
                      onEdit={
                        canManage
                          ? (trigger) =>
                              open(
                                directoryOnly
                                  ? { kind: "edit-employee", employee: member }
                                  : { kind: "member-edit", member },
                                trigger,
                              )
                          : undefined
                      }
                      onInvite={
                        canManage && directoryOnly
                          ? (trigger) =>
                              open(
                                { kind: "invite", employee: member },
                                trigger,
                              )
                          : undefined
                      }
                      onRemove={
                        canManage
                          ? (trigger) =>
                              open({ kind: "member-remove", member }, trigger)
                          : undefined
                      }
                    />
                  </li>
                );
              })}
            </ul>
          ) : (
            <ul className={styles.grid} role="list">
              {visibleInvitations.map((invitation) => (
                <li key={invitation.id}>
                  <TeamInvitationCard
                    invitation={invitation}
                    onRevoke={(trigger) =>
                      open({ kind: "revoke", invitation }, trigger)
                    }
                  />
                </li>
              ))}
            </ul>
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
      {dialog &&
        (dialog.intent.kind === "invite" ||
        dialog.intent.kind === "add" ||
        dialog.intent.kind === "edit-employee" ||
        dialog.intent.kind === "revoke" ? (
          <TeamDialog
            intent={dialog.intent}
            returnFocus={dialog.trigger}
            onClose={closeDialog}
          />
        ) : (
          <TeamMemberDialog
            intent={dialog.intent}
            returnFocus={dialog.trigger}
            onClose={closeDialog}
          />
        ))}
    </div>
  );
}
