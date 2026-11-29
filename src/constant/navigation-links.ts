import type { IconName } from "@/components/shared/icon";

type NavigationItem = { label: string; icon: IconName };

export const navigationLinks = {
  available: [{ label: "Dashboard", href: "/", icon: "dashboard" }],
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
    { label: "Reports", icon: "reports" },
    { label: "Branches", icon: "branches" },
    { label: "Team", icon: "team" },
    { label: "Roles & permissions", icon: "key" },
    { label: "Audit logs", icon: "audit" },
    { label: "Security", icon: "lock" },
    { label: "Notifications", icon: "notifications" },
    { label: "Settings", icon: "settings" },
  ],
} satisfies {
  available: readonly (NavigationItem & { href: string })[];
  planned: readonly NavigationItem[];
};
