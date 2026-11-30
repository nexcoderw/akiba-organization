import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/shared/button";
import { Icon } from "@/components/shared/icon";
import { Input } from "@/components/shared/input";
import {
  permissionGroups,
  type Role,
  type RoleWorkspace,
} from "@/lib/roles/contracts";
import type { RoleQuery } from "@/lib/roles/roles.server";
import { RoleForm } from "./role-form";
import styles from "./roles-workspace.module.css";

export function RolesPage({ children }: { children: ReactNode }) {
  return (
    <section className={styles.workspace}>
      <header>
        <h1>Roles &amp; Permissions</h1>
        <p>Manage what teammates can access in your organization.</p>
      </header>
      {children}
    </section>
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

function href(query: RoleQuery): string {
  const params = new URLSearchParams();
  if (query.roleId) params.set("roleId", query.roleId);
  if (query.rolesAfter) params.set("rolesAfter", query.rolesAfter);
  if (query.membersAfter) params.set("membersAfter", query.membersAfter);
  return params.size ? `/roles?${params.toString()}` : "/roles";
}

function PermissionEditor({
  keys,
  selected = [],
}: {
  keys: string[];
  selected?: string[];
}) {
  return (
    <fieldset className={styles.permissions}>
      <legend>Permissions</legend>
      {keys.length === 0 && (
        <p>Your account has no permissions it can delegate.</p>
      )}
      {permissionGroups.map(({ title, permissions }) => {
        const available = permissions.filter(([key]) => keys.includes(key));
        if (!available.length) return null;
        return (
          <fieldset key={title}>
            <legend>{title}</legend>
            {available.map(([key, label]) => (
              <label key={key}>
                <input
                  type="checkbox"
                  name="permissions"
                  value={key}
                  defaultChecked={selected.includes(key)}
                />
                {label}
              </label>
            ))}
          </fieldset>
        );
      })}
    </fieldset>
  );
}

function RoleSelection({
  data,
  query,
}: {
  data: RoleWorkspace;
  query: RoleQuery;
}) {
  return (
    <section className={styles.card}>
      <h2>Organization roles</h2>
      {data.roles.length === 0 && <p>No roles on this page.</p>}
      <ul className={styles.list}>
        {data.roles.map((role) => (
          <li key={role.id}>
            <Link
              href={href({ roleId: role.id, rolesAfter: query.rolesAfter })}
              prefetch={false}
              aria-current={query.roleId === role.id ? "page" : undefined}
            >
              <strong>{role.name}</strong>
              <span>
                {role.isSystem
                  ? "Protected"
                  : role.isActive
                    ? "Custom"
                    : "Disabled"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className={styles.pagination}>
        {query.rolesAfter && (
          <Link href={href({ roleId: query.roleId })}>First page</Link>
        )}
        {data.rolesNext && (
          <Link
            href={href({ roleId: query.roleId, rolesAfter: data.rolesNext })}
          >
            More roles
          </Link>
        )}
      </div>
    </section>
  );
}

function RoleDetails({
  role,
  data,
  query,
}: {
  role: Role;
  data: RoleWorkspace;
  query: RoleQuery;
}) {
  return (
    <section className={styles.card}>
      <header>
        <h2>{role.name}</h2>
        {role.description && <p>{role.description}</p>}
      </header>
      {role.isSystem && <p>The built-in Owner role is protected.</p>}
      {!role.isActive && (
        <p>This role is disabled. Its assignments are retained.</p>
      )}
      {role.editable ? (
        <>
          <RoleForm key={`permissions-${role.id}-${role.version}`}>
            <RoleFields role={role} action="permissions" />
            <PermissionEditor
              keys={data.delegableKeys}
              selected={role.permissionKeys}
            />
            <Button type="submit">Save permissions</Button>
          </RoleForm>
          <details className={styles.disable}>
            <summary>Disable role</summary>
            <p>
              Teammates lose this role’s grants and affected sessions are
              revoked.
            </p>
            <RoleForm>
              <RoleFields role={role} action="disable" />
              <Button type="submit" variant="danger">
                Disable this role
              </Button>
            </RoleForm>
          </details>
        </>
      ) : (
        <>
          <h3>Permissions</h3>
          {role.permissionKeys.length === 0 && (
            <p>This role has no permissions.</p>
          )}
          {permissionGroups.map(({ title, permissions }) => {
            const included = permissions.filter(([key]) =>
              role.permissionKeys.includes(key),
            );
            if (!included.length) return null;
            return (
              <div key={title}>
                <strong>{title}</strong>
                <ul>
                  {included.map(([key, label]) => (
                    <li key={key}>{label}</li>
                  ))}
                </ul>
              </div>
            );
          })}
        </>
      )}
      {role.assignable && (
        <section className={styles.members}>
          <h3>Team assignments</h3>
          {data.members.length === 0 && (
            <p>No eligible teammates on this page.</p>
          )}
          <ul className={styles.list}>
            {data.members.map((member) => (
              <li className={styles.member} key={member.id}>
                <div>
                  <strong>{member.name}</strong>
                  <p>{member.assigned ? "Assigned" : "Not assigned"}</p>
                </div>
                <RoleForm>
                  <RoleFields role={role} action="assignments" />
                  <input type="hidden" name="membershipId" value={member.id} />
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
                    size="sm"
                    variant="secondary"
                    aria-label={`${member.assigned ? "Remove role from" : "Assign role to"} ${member.name}`}
                  >
                    {member.assigned ? "Remove role" : "Assign role"}
                  </Button>
                </RoleForm>
              </li>
            ))}
          </ul>
          <div className={styles.pagination}>
            {query.membersAfter && (
              <Link href={href({ ...query, membersAfter: undefined })}>
                First teammate page
              </Link>
            )}
            {data.membersNext && (
              <Link href={href({ ...query, membersAfter: data.membersNext })}>
                More teammates
              </Link>
            )}
          </div>
        </section>
      )}
    </section>
  );
}

function RoleFields({ role, action }: { role: Role; action: string }) {
  return (
    <>
      <input type="hidden" name="action" value={action} />
      <input type="hidden" name="roleId" value={role.id} />
      <input type="hidden" name="version" value={role.version} />
    </>
  );
}

export function RolesWorkspace({
  data,
  query,
}: {
  data: RoleWorkspace;
  query: RoleQuery;
}) {
  return (
    <>
      {!data.writesEnabled && (
        <RoleNotice title="Role changes are unavailable">
          You can view organization roles while write access is being verified.
        </RoleNotice>
      )}
      {data.canCreate && (
        <details className={styles.card}>
          <summary>Create a custom role</summary>
          <RoleForm>
            <input type="hidden" name="action" value="create" />
            <Input
              id="role-name"
              name="name"
              label="Role name"
              placeholder="e.g. Team lead"
              maxLength={120}
              required
            />
            <Input
              id="role-key"
              name="key"
              label="Role identifier"
              placeholder="e.g. team-lead"
              pattern="[a-z][a-z0-9]*(-[a-z0-9]+)*"
              maxLength={56}
              required
            />
            <Input
              id="role-description"
              name="description"
              label="Description"
              maxLength={500}
            />
            <PermissionEditor keys={data.delegableKeys} />
            <Button type="submit">Create role</Button>
          </RoleForm>
        </details>
      )}
      <div className={styles.columns}>
        <RoleSelection data={data} query={query} />
        {data.selectedRole ? (
          <RoleDetails role={data.selectedRole} data={data} query={query} />
        ) : (
          <RoleNotice title="Select a role">
            Choose a role to see its permissions and team assignments.
          </RoleNotice>
        )}
      </div>
    </>
  );
}
