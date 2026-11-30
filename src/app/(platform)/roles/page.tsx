import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import {
  RoleNotice,
  RolesPage,
  RolesWorkspace,
} from "@/components/roles/roles-workspace";
import { LoadingState } from "@/components/shared/loading-state";
import { isRoleId } from "@/lib/roles/contracts";
import { readRoles, type RoleQuery } from "@/lib/roles/roles.server";

export const metadata: Metadata = { title: "Roles & Permissions · Akiba" };
export const instant = false;

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function Workspace({ searchParams }: Props) {
  const params = await searchParams;
  const query: RoleQuery = {
    roleId: isRoleId(params.roleId) ? params.roleId : undefined,
    rolesAfter: isRoleId(params.rolesAfter) ? params.rolesAfter : undefined,
    membersAfter: isRoleId(params.membersAfter)
      ? params.membersAfter
      : undefined,
  };
  const result = await readRoles(query);
  if (result.kind === "signed-out") redirect("/login?expired=1&next=%2Froles");
  return (
    <RolesPage>
      {result.kind === "ready" ? (
        <RolesWorkspace data={result.data} query={query} />
      ) : result.kind === "locked" ? (
        <RoleNotice title="Your plan doesn’t include Roles & Permissions">
          Ask your platform administrator about a plan that includes custom
          roles.
        </RoleNotice>
      ) : result.kind === "denied" ? (
        <RoleNotice title="Role access is restricted">
          Ask your organization owner for permission to view roles.
        </RoleNotice>
      ) : result.kind === "not-found" ? (
        <RoleNotice title="Role unavailable">
          <Link href="/roles">Return to the role list</Link>
        </RoleNotice>
      ) : (
        <RoleNotice title="We couldn’t load your roles">
          Refresh the page to try again.
        </RoleNotice>
      )}
    </RolesPage>
  );
}

export default function RoleManagementPage(props: Props) {
  return (
    <Suspense fallback={<LoadingState phase="workspace" />}>
      <Workspace {...props} />
    </Suspense>
  );
}
