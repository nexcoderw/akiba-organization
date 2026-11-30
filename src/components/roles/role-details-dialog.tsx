"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Button } from "@/components/shared/button";
import { Dialog } from "@/components/shared/dialog";
import { Icon } from "@/components/shared/icon";
import type { Role, RoleMember } from "@/lib/roles/contracts";
import { roleStatus } from "./role-card";
import { RoleFields, RoleForm } from "./role-form";
import styles from "./role-details-dialog.module.css";

export function RoleDetailsDialog({
  role,
  members,
  firstMemberHref,
  nextMemberHref,
  returnFocus,
  onClose,
  onEdit,
  onDeleted,
}: {
  role: Role;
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
  const deleting = confirmDelete && role.editable;

  return (
    <Dialog
      title={
        deleting ? (
          "Delete role"
        ) : (
          <span className={styles.title}>{role.name}</span>
        )
      }
      size="large"
      returnFocus={returnFocus}
      onClose={onClose}
      dismissible={!pending}
      footer={
        deleting ? (
          <>
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => setConfirmDelete(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              type="submit"
              form={removeId}
              pending={pending}
              loadingLabel="Deleting role"
            >
              Delete role
            </Button>
          </>
        ) : role.editable ? (
          <>
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => setConfirmDelete(true)}
            >
              Delete role
            </Button>
            <Button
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
            Delete <strong>{role.name}</strong>? Teammates will lose any access
            granted through this role. The change will appear in the audit log.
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
              <dd>{roleStatus(role)}</dd>
            </div>
            <div className={styles.description}>
              <dt>Description</dt>
              <dd>{role.description ?? "No description added."}</dd>
            </div>
          </dl>
          {role.assignable && (
            <section className={styles.team}>
              <h3>Team assignments</h3>
              {members.length ? (
                <ul className={styles.members} role="list">
                  {members.map((member) => (
                    <li key={member.id}>
                      <div>
                        <strong>{member.name}</strong>
                        <p>{member.assigned ? "Assigned" : "Not assigned"}</p>
                      </div>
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
              ) : (
                <p>No eligible teammates on this page.</p>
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
