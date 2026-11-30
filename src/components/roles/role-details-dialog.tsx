"use client";

import Link from "next/link";
import { useId, useState, type CSSProperties } from "react";
import { Button } from "@/components/shared/button";
import { Dialog } from "@/components/shared/dialog";
import { Icon } from "@/components/shared/icon";
import type { Role, RoleMember } from "@/lib/roles/contracts";
import { roleStatus } from "./role-card";
import { RoleFields, RoleForm } from "./role-form";
import styles from "./role-details-dialog.module.css";

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/u)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => Array.from(part)[0] ?? "")
    .join("")
    .toLocaleUpperCase();
}

export function RoleDetailsDialog({
  role,
  loading,
  members,
  firstMemberHref,
  nextMemberHref,
  returnFocus,
  onClose,
  onEdit,
  onDeleted,
}: {
  role: Role;
  loading: boolean;
  members: readonly RoleMember[];
  firstMemberHref?: string;
  nextMemberHref?: string;
  returnFocus?: HTMLElement | null;
  onClose: () => void;
  onEdit: () => void;
  onDeleted: () => void;
}) {
  const removeId = useId();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, setPending] = useState(false);
  const editable = !loading && role.editable;
  const deleting = confirmDelete && editable;

  return (
    <Dialog
      title={
        <span className={styles.heading}>
          <span className={styles.mark} data-danger={deleting}>
            <Icon
              name={deleting ? "warning" : role.isSystem ? "lock" : "key"}
            />
          </span>
          <span>{deleting ? "Delete role" : role.name}</span>
        </span>
      }
      size="large"
      returnFocus={returnFocus}
      onClose={onClose}
      dismissible={!pending}
      footer={
        deleting ? (
          <>
            <Button
              className={styles.action}
              variant="secondary"
              disabled={pending}
              onClick={() => setConfirmDelete(false)}
            >
              Cancel
            </Button>
            <Button
              className={styles.action}
              variant="danger"
              type="submit"
              form={removeId}
              pending={pending}
              loadingLabel="Deleting role"
            >
              Delete role
            </Button>
          </>
        ) : editable ? (
          <>
            <Button
              variant="ghost"
              className={`${styles.action} ${styles.remove}`}
              icon={<Icon name="close" />}
              disabled={pending}
              onClick={() => setConfirmDelete(true)}
            >
              Delete role
            </Button>
            <Button
              className={styles.action}
              icon={<Icon name="edit" />}
              disabled={pending}
              onClick={onEdit}
            >
              Edit role
            </Button>
          </>
        ) : undefined
      }
    >
      {deleting ? (
        <div className={styles.confirmation}>
          <p>
            <strong>{role.name}</strong> will be disabled. Teammates will lose
            any access granted by this role. The change will appear in the audit
            log.
          </p>
          <RoleForm
            id={removeId}
            successMessage="Role deleted."
            onSaved={onDeleted}
            onPendingChange={setPending}
          >
            <RoleFields role={role} action="delete" />
          </RoleForm>
        </div>
      ) : (
        <div className={styles.details}>
          <dl className={styles.facts}>
            <div>
              <dt>Role type</dt>
              <dd>{role.isSystem ? "Built-in" : "Custom"}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>
                <span
                  className={styles.badge}
                  data-tone={
                    role.isSystem
                      ? "protected"
                      : role.isActive
                        ? "active"
                        : undefined
                  }
                >
                  {roleStatus(role)}
                </span>
              </dd>
            </div>
            <div className={styles.description}>
              <dt>Description</dt>
              <dd>{role.description ?? "No description added."}</dd>
            </div>
          </dl>
          {loading && (
            <div className={styles.loading} role="status">
              <p>Loading role details…</p>
              <div className={styles.skeleton} aria-hidden="true">
                <span />
                <span />
              </div>
            </div>
          )}
          {!loading && role.assignable && (
            <section className={styles.team}>
              <header className={styles.teamHeading}>
                <h3>Team assignments</h3>
                <p>Assign or remove this role for eligible teammates.</p>
              </header>
              {members.length ? (
                <div className={styles.table}>
                  {/* Column labels; each row already exposes the same info to assistive tech. */}
                  <div className={styles.tableHead} aria-hidden="true">
                    <span>Teammate</span>
                    <span>Status</span>
                    <span>Action</span>
                  </div>
                  <ul className={styles.members} role="list">
                    {members.map((member, index) => (
                      <li
                        key={member.id}
                        style={{ "--i": index } as CSSProperties}
                      >
                        <div className={styles.memberIdentity}>
                          <span
                            className={styles.memberMark}
                            aria-hidden="true"
                          >
                            {initials(member.name)}
                          </span>
                          <strong>{member.name}</strong>
                        </div>
                        <span
                          className={styles.memberStatus}
                          data-assigned={member.assigned}
                        >
                          {member.assigned ? "Assigned" : "Not assigned"}
                        </span>
                        <RoleForm
                          successMessage={
                            member.assigned ? "Role removed." : "Role assigned."
                          }
                          onPendingChange={setPending}
                        >
                          <RoleFields role={role} action="assignments" />
                          <input
                            type="hidden"
                            name="membershipId"
                            value={member.id}
                          />
                          <input
                            type="hidden"
                            name="membershipVersion"
                            value={member.version}
                          />
                          <input
                            type="hidden"
                            name="assign"
                            value={String(!member.assigned)}
                          />
                          <Button
                            type="submit"
                            variant="secondary"
                            size="sm"
                            disabled={pending}
                            aria-label={`${member.assigned ? "Remove role from" : "Assign role to"} ${member.name}`}
                          >
                            {member.assigned ? "Remove role" : "Assign role"}
                          </Button>
                        </RoleForm>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className={styles.empty}>
                  No eligible teammates on this page.
                </p>
              )}
              {!pending && (firstMemberHref || nextMemberHref) && (
                <nav className={styles.memberPages} aria-label="Teammate pages">
                  {firstMemberHref && (
                    <Link
                      href={firstMemberHref}
                      prefetch={false}
                      scroll={false}
                    >
                      First teammate page
                    </Link>
                  )}
                  {nextMemberHref && (
                    <Link href={nextMemberHref} prefetch={false} scroll={false}>
                      More teammates
                    </Link>
                  )}
                </nav>
              )}
            </section>
          )}
        </div>
      )}
    </Dialog>
  );
}
