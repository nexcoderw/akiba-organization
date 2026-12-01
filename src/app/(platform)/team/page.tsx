import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { TeamWorkspace } from "@/components/team/team-workspace";
import { LoadingState } from "@/components/shared/loading-state";
import { getSession } from "@/lib/auth/session.server";
import { isRoleId } from "@/lib/roles/contracts";
import { readTeamInvitations, readTeamMembers } from "@/lib/team/team.server";

export const metadata: Metadata = { title: "Team · Akiba" };
export const instant = false;

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function TeamContent({ searchParams }: Props) {
  const [session, params] = await Promise.all([getSession(), searchParams]);
  if (session.kind === "unauthenticated")
    redirect("/login?expired=1&next=%2Fteam");
  if (session.kind !== "authenticated") return null;

  const tab = params.tab === "invitations" ? "invitations" : "members";
  const after = isRoleId(params.after) ? params.after : undefined;
  const [members, invitations] = await Promise.all([
    tab === "members" ? readTeamMembers(after) : null,
    readTeamInvitations(tab === "invitations" ? after : undefined),
  ]);
  if (members?.kind === "signed-out" || invitations.kind === "signed-out") {
    redirect("/login?expired=1&next=%2Fteam");
  }

  return (
    <TeamWorkspace
      tab={tab}
      after={after}
      members={members}
      invitations={tab === "invitations" ? invitations : null}
      invitationAccess={invitations.kind}
      signedInEmail={session.session.email}
    />
  );
}

export default function TeamPage(props: Props) {
  return (
    <Suspense fallback={<LoadingState phase="workspace" />}>
      <TeamContent {...props} />
    </Suspense>
  );
}
