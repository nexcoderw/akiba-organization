"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/shared/button";
import { EmptyState } from "@/components/shared/empty-state";
import { Icon } from "@/components/shared/icon";
import { ListSearch } from "@/components/shared/list-search";
import { PageHeader, PageToolbar } from "@/components/shared/page-header";
import { StatusFilter } from "@/components/shared/status-filter";
import { useToast } from "@/components/shared/toast";
import type { Role, RoleWorkspace } from "@/lib/roles/contracts";
import type { RoleQuery } from "@/lib/roles/roles.server";
import { RoleCard, roleStatus } from "./role-card";
import { RoleDeleteDialog } from "./role-delete-dialog";
import { RoleDetailsDialog } from "./role-details-dialog";
import { RoleEditorDialog } from "./role-form";
import styles from "./roles-workspace.module.css";

const statusOptions = [
  { value: "Active", label: "Active" },
  { value: "Protected", label: "Protected" },
  { value: "Disabled", label: "Disabled" },
] as const;

type Status = (typeof statusOptions)[number]["value"];

export function RolesPage({
  children,
  actions,
}: {
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className={styles.workspace}>
      <PageHeader
        title="Roles & Permissions"
        description="View and manage the roles in your organization."
        actions={actions}
      />
      {children}
    </div>
  );
}

export function RoleNotice({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.notice}>
      <Icon name="lock" />
      <div>
        <h2>{title}</h2>
        <p>{children}</p>
      </div>
    </section>
  );
}

function href({ roleId, rolesAfter, membersAfter }: RoleQuery): string {
  const params = new URLSearchParams();
  if (roleId) params.set("roleId", roleId);
  if (rolesAfter) params.set("rolesAfter", rolesAfter);
  if (membersAfter) params.set("membersAfter", membersAfter);
  return params.size ? `/roles?${params.toString()}` : "/roles";
}

export function RolesWorkspace({
  data,
  query,
}: {
  data: RoleWorkspace;
  query: RoleQuery;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, navigate] = useTransition();
  const [term, setTerm] = useState("");
  const [status, setStatus] = useState<Status>();
  const [editor, setEditor] = useState<{
    role?: Role;
    trigger: HTMLElement | null;
  } | null>(null);
  const [deletion, setDeletion] = useState<{
    role: Role;
    trigger: HTMLElement | null;
  } | null>(null);
  const [detailsTrigger, setDetailsTrigger] =
    useState<HTMLButtonElement | null>(null);
  const [visibleRole, setVisibleRole] = useOptimistic(data.selectedRole);
  const confirmedRole =
    data.selectedRole?.id === visibleRole?.id ? data.selectedRole : null;
  const dialogRole = confirmedRole ?? visibleRole;
  const search = term.trim().toLocaleLowerCase("en");
  const visible = data.roles.filter(
    (role) =>
      (!status || roleStatus(role) === status) &&
      (role.name.toLocaleLowerCase("en").includes(search) ||
        role.description?.toLocaleLowerCase("en").includes(search)),
  );
  const count = data.roles.length;
  const noun = count === 1 ? "role" : "roles";

  function openDetails(role: Role, trigger: HTMLButtonElement) {
    setDetailsTrigger(trigger);
    navigate(() => {
      setVisibleRole(role);
      router.push(href({ rolesAfter: query.rolesAfter, roleId: role.id }), {
        scroll: false,
      });
    });
  }

  function closeDetails() {
    navigate(() => {
      setVisibleRole(null);
      router.replace(href({ rolesAfter: query.rolesAfter }), { scroll: false });
    });
  }

  return (
    <RolesPage
      actions={
        data.canCreate ? (
          <Button
            icon={<Icon name="add" />}
            aria-haspopup={data.writesEnabled ? "dialog" : undefined}
            onClick={(event) => {
              if (!data.writesEnabled) {
                toast.warning("Role creation is currently paused.");
                return;
              }
              setEditor({ trigger: event.currentTarget });
            }}
          >
            Add role
          </Button>
        ) : undefined
      }
    >
      <section
        className={styles.registry}
        aria-label="Organization roles"
        aria-busy={pending}
      >
        <PageToolbar
          summary={
            <p role="status">
              {status || search
                ? `${visible.length} of ${count} ${noun} in this view`
                : `${count} ${noun} in this view`}
            </p>
          }
          tools={
            <>
              <ListSearch
                label="Search roles"
                placeholder="Search by name or description…"
                term={term}
                onTermChange={setTerm}
              />
              <StatusFilter
                options={statusOptions}
                status={status}
                onChange={setStatus}
              />
            </>
          }
        />
        {visible.length > 0 ? (
          <ul className={styles.grid} role="list">
            {visible.map((role) => (
              <li key={role.id}>
                <RoleCard
                  role={role}
                  onOpen={(trigger) => openDetails(role, trigger)}
                  onEdit={(trigger) => setEditor({ role, trigger })}
                  onDelete={(trigger) => setDeletion({ role, trigger })}
                />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title={
              search || status ? "No matching roles" : "No roles in this view"
            }
            description={
              search || status
                ? "Clear your search and filters to see the roles on this page."
                : "Organization roles will appear here."
            }
          >
            {(search || status) && (
              <Button
                variant="secondary"
                onClick={() => {
                  setTerm("");
                  setStatus(undefined);
                }}
              >
                Clear filters
              </Button>
            )}
          </EmptyState>
        )}
        {(query.rolesAfter || data.rolesNext) && (
          <nav className={styles.pagination} aria-label="Role pages">
            {query.rolesAfter && (
              <Link href="/roles" prefetch={false}>
                First page
              </Link>
            )}
            {data.rolesNext && (
              <Link
                href={href({ rolesAfter: data.rolesNext })}
                prefetch={false}
              >
                More roles
              </Link>
            )}
          </nav>
        )}
      </section>
      {deletion ? (
        <RoleDeleteDialog
          role={deletion.role}
          returnFocus={deletion.trigger}
          onClose={() => setDeletion(null)}
          onDeleted={() => {
            setDeletion(null);
            if (dialogRole?.id === deletion.role.id) closeDetails();
          }}
        />
      ) : editor ? (
        <RoleEditorDialog
          role={editor.role}
          returnFocus={editor.trigger}
          onClose={() => setEditor(null)}
          onSaved={() => setEditor(null)}
        />
      ) : dialogRole ? (
        <RoleDetailsDialog
          key={dialogRole.id}
          role={dialogRole}
          loading={!confirmedRole}
          members={confirmedRole ? data.members : []}
          firstMemberHref={
            query.membersAfter
              ? href({ ...query, membersAfter: undefined })
              : undefined
          }
          nextMemberHref={
            data.membersNext
              ? href({ ...query, membersAfter: data.membersNext })
              : undefined
          }
          returnFocus={detailsTrigger}
          onClose={closeDetails}
          onEdit={() => {
            if (confirmedRole)
              setEditor({ role: confirmedRole, trigger: detailsTrigger });
          }}
          onDelete={() => {
            if (confirmedRole)
              setDeletion({ role: confirmedRole, trigger: detailsTrigger });
          }}
        />
      ) : null}
    </RolesPage>
  );
}
