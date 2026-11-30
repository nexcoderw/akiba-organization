import type { IconName } from "@/components/shared/icon";

export type NavigationItem = {
  label: string;
  href: string;
  icon: IconName;
};

const dashboard: NavigationItem = {
  label: "Dashboard",
  href: "/",
  icon: "dashboard",
};

const featureLinks: readonly (NavigationItem & { featureKey: string })[] = [
  {
    label: "Roles & permissions",
    href: "/roles",
    icon: "key",
    featureKey: "organization.roles_management",
  },
  {
    label: "Reports",
    href: "/reports",
    icon: "reports",
    featureKey: "organization.advanced_reports",
  },
  {
    label: "Branches",
    href: "/branches",
    icon: "branches",
    featureKey: "organization.branches",
  },
  {
    label: "Audit logs",
    href: "/audit-logs",
    icon: "audit",
    featureKey: "organization.audit_exports",
  },
];

export function navigationForSubscription(
  featureKeys: readonly string[] | null,
): NavigationItem[] {
  const included = new Set(featureKeys);
  return [
    dashboard,
    ...featureLinks
      .filter(({ featureKey }) => included.has(featureKey))
      .map(({ href, icon, label }) => ({ href, icon, label })),
  ];
}
