"use client";

import {
  Add01Icon,
  Alert02Icon,
  AlertCircleIcon,
  ArrowDown01Icon,
  ArrowRight01Icon,
  Building02Icon,
  Cancel01Icon,
  CancelCircleIcon,
  Cash01Icon,
  ChartBarLineIcon,
  CreditCardIcon,
  DashboardSquare01Icon,
  Delete02Icon,
  FilterIcon,
  InformationCircleIcon,
  Invoice01Icon,
  Key01Icon,
  LockPasswordIcon,
  Login03Icon,
  Logout01Icon,
  Mail01Icon,
  Menu01Icon,
  Notification01Icon,
  PackageIcon,
  PencilEdit01Icon,
  Search01Icon,
  Settings01Icon,
  ShoppingBag01Icon,
  ShoppingCart01Icon,
  Store01Icon,
  TextAlignLeftIcon,
  Tick02Icon,
  TruckIcon,
  UserGroupIcon,
  UserIcon,
  ViewIcon,
  ViewOffSlashIcon,
  Wallet01Icon,
} from "@hugeicons/core-free-icons";
import {
  HugeiconsIcon,
  type HugeiconsIconProps,
  type IconSvgElement,
} from "@hugeicons/react";
import styles from "./icon.module.css";

export type IconName =
  | "add"
  | "edit"
  | "filter"
  | "search"
  | "arrow-right"
  | "audit"
  | "branches"
  | "cash"
  | "check"
  | "chevron-down"
  | "close"
  | "close-circle"
  | "dashboard"
  | "delete"
  | "email"
  | "eye"
  | "eye-off"
  | "error"
  | "expenses"
  | "info"
  | "inventory"
  | "invoice"
  | "key"
  | "list"
  | "login"
  | "lock"
  | "logout"
  | "notifications"
  | "payments"
  | "products"
  | "purchasing"
  | "reports"
  | "sales"
  | "settings"
  | "suppliers"
  | "team"
  | "text"
  | "user"
  | "warning";

const icons: Record<IconName, IconSvgElement> = {
  add: Add01Icon,
  edit: PencilEdit01Icon,
  filter: FilterIcon,
  search: Search01Icon,
  "arrow-right": ArrowRight01Icon,
  audit: InformationCircleIcon,
  branches: Building02Icon,
  cash: Cash01Icon,
  check: Tick02Icon,
  "chevron-down": ArrowDown01Icon,
  close: Cancel01Icon,
  "close-circle": CancelCircleIcon,
  dashboard: DashboardSquare01Icon,
  delete: Delete02Icon,
  email: Mail01Icon,
  eye: ViewIcon,
  "eye-off": ViewOffSlashIcon,
  error: AlertCircleIcon,
  expenses: Wallet01Icon,
  info: InformationCircleIcon,
  inventory: PackageIcon,
  invoice: Invoice01Icon,
  key: Key01Icon,
  list: Menu01Icon,
  login: Login03Icon,
  lock: LockPasswordIcon,
  logout: Logout01Icon,
  notifications: Notification01Icon,
  payments: CreditCardIcon,
  products: Store01Icon,
  purchasing: ShoppingBag01Icon,
  reports: ChartBarLineIcon,
  sales: ShoppingCart01Icon,
  settings: Settings01Icon,
  suppliers: TruckIcon,
  team: UserGroupIcon,
  text: TextAlignLeftIcon,
  user: UserIcon,
  warning: Alert02Icon,
};

/** Decorative by default; put an accessible name on the enclosing control. */
export function Icon({
  name,
  className = "",
  ...props
}: Omit<
  HugeiconsIconProps,
  "icon" | "altIcon" | "showAlt" | "children" | "name"
> & {
  name: IconName;
}) {
  return (
    <HugeiconsIcon
      icon={icons[name]}
      size={20}
      strokeWidth={1.7}
      aria-hidden="true"
      focusable="false"
      {...props}
      className={`${styles.icon} ${className}`}
    />
  );
}
