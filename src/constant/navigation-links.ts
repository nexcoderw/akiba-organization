import type { IconName } from "@/components/shared/icon";

type NavigationItem = { label: string; icon: IconName };

export const navigationLinks = {
  available: [
    { label: "Dashboard", href: "/", icon: "dashboard" },
    { label: "Roles & permissions", href: "/roles", icon: "key" },
    { label: "Reports", href: "/reports", icon: "reports" },
    { label: "Branches", href: "/branches", icon: "branches" },
    { label: "Audit logs", href: "/audit-logs", icon: "audit" },
  ],
  planned: [
    { label: "Products & services", icon: "products" },
    { label: "Inventory", icon: "inventory" },
    { label: "Sales", icon: "sales" },
    { label: "Purchasing", icon: "purchasing" },
    { label: "Customers", icon: "user" },
    { label: "Suppliers", icon: "suppliers" },
    { label: "Invoices", icon: "invoice" },
    { label: "Payments", icon: "payments" },
    { label: "Expenses", icon: "expenses" },
    { label: "Cash registers", icon: "cash" },
    { label: "Team", icon: "team" },
    { label: "Security", icon: "lock" },
  ],
} satisfies {
  available: readonly (NavigationItem & { href: string })[];
  planned: readonly NavigationItem[];
};
