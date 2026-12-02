import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LoadingState } from "@/components/shared/loading-state";
import { UnderConstruction } from "@/components/shared/under-construction";
import { plannedWorkspaces } from "@/constant/navigation-links";

export const metadata: Metadata = { title: "Planned workspace · Akiba" };

type WorkspacePageProps = {
  params: Promise<{ workspace: string }>;
};

export function generateStaticParams() {
  return plannedWorkspaces.map(({ slug }) => ({ workspace: slug }));
}

async function WorkspaceContent({ params }: WorkspacePageProps) {
  const { workspace } = await params;
  const planned = plannedWorkspaces.find(({ slug }) => slug === workspace);
  if (!planned) notFound();
  return (
    <UnderConstruction
      title={planned.label}
      description={planned.description}
      icon={planned.icon}
    />
  );
}

export default function PlannedWorkspacePage({ params }: WorkspacePageProps) {
  return (
    <Suspense fallback={<LoadingState phase="workspace" />}>
      <WorkspaceContent params={params} />
    </Suspense>
  );
}
