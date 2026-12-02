import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UnderConstruction } from "@/components/shared/under-construction";
import { plannedWorkspaces } from "@/constant/navigation-links";

type WorkspacePageProps = {
  params: Promise<{ workspace: string }>;
};

export function generateStaticParams() {
  return plannedWorkspaces.map(({ slug }) => ({ workspace: slug }));
}

async function getWorkspace(params: WorkspacePageProps["params"]) {
  const { workspace } = await params;
  const planned = plannedWorkspaces.find(({ slug }) => slug === workspace);
  if (!planned) notFound();
  return planned;
}

export async function generateMetadata({
  params,
}: WorkspacePageProps): Promise<Metadata> {
  const { label } = await getWorkspace(params);
  return { title: `${label} · Akiba` };
}

export default async function PlannedWorkspacePage({
  params,
}: WorkspacePageProps) {
  const { label, description, icon } = await getWorkspace(params);
  return (
    <UnderConstruction title={label} description={description} icon={icon} />
  );
}
