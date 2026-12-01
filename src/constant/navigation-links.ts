import type { IconName } from "@/components/shared/icon";

type NavigationItem = {
  label: string;
  href: string;
  icon: IconName;
};

export const navigationLinks: readonly NavigationItem[] = [
  { label: "Dashboard", href: "/", icon: "dashboard" },
  { label: "Team", href: "/team", icon: "team" },
  { label: "Roles & permissions", href: "/roles", icon: "key" },
  { label: "Reports", href: "/reports", icon: "reports" },
  { label: "Branches", href: "/branches", icon: "branches" },
  { label: "Audit logs", href: "/audit-logs", icon: "audit" },
];
