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

type PlannedWorkspace = {
  slug: string;
  label: string;
  icon: IconName;
  description: string;
};

const plannedGroups: readonly {
  label: string;
  workspaces: readonly PlannedWorkspace[];
}[] = [
  {
    label: "Operations",
    workspaces: [
      {
        slug: "customers",
        label: "Customers",
        icon: "team",
        description:
          "Keep customer records, contacts, and account history together.",
      },
      {
        slug: "sales",
        label: "Sales",
        icon: "sales",
        description:
          "Manage sales orders and follow their progress through fulfillment.",
      },
      {
        slug: "products",
        label: "Products & services",
        icon: "products",
        description: "Maintain your catalog, pricing, and service details.",
      },
      {
        slug: "inventory",
        label: "Inventory",
        icon: "inventory",
        description:
          "Track stock levels, movements, and adjustments across branches.",
      },
      {
        slug: "suppliers",
        label: "Suppliers",
        icon: "suppliers",
        description:
          "Keep supplier contacts, terms, and purchasing history in one place.",
      },
      {
        slug: "purchasing",
        label: "Purchasing",
        icon: "purchasing",
        description: "Manage purchase orders and track what has been received.",
      },
    ],
  },
  {
    label: "Finance",
    workspaces: [
      {
        slug: "invoices",
        label: "Invoices",
        icon: "invoice",
        description:
          "Manage invoices and see which balances are still outstanding.",
      },
      {
        slug: "payments",
        label: "Payments",
        icon: "payments",
        description:
          "Record payments and match them to the invoices they settle.",
      },
      {
        slug: "expenses",
        label: "Expenses",
        icon: "expenses",
        description: "Record expenses, attach receipts, and review spending.",
      },
      {
        slug: "budgets",
        label: "Budgets",
        icon: "cash",
        description:
          "Plan spending and compare actual costs with your budgets.",
      },
    ],
  },
  {
    label: "People & projects",
    workspaces: [
      {
        slug: "payroll",
        label: "Payroll",
        icon: "cash",
        description: "Prepare pay runs and review employee payment records.",
      },
      {
        slug: "projects",
        label: "Projects",
        icon: "list",
        description:
          "Coordinate project work, tasks, and milestones across your team.",
      },
      {
        slug: "documents",
        label: "Documents",
        icon: "text",
        description:
          "Organize shared documents and keep important records easy to find.",
      },
    ],
  },
];

const plannedNavigationGroups = plannedGroups.map(({ label, workspaces }) => ({
  label,
  links: workspaces.map((workspace) => ({
    ...workspace,
    href: `/workspace/${workspace.slug}`,
  })),
}));

export const plannedWorkspaces = plannedNavigationGroups.flatMap(
  ({ links }) => links,
);

export const navigationGroups = [
  { label: "Workspace", links: navigationLinks },
  ...plannedNavigationGroups,
];
