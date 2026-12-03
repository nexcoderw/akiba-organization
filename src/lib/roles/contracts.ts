import { isRecord } from "../auth/contracts";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

export function isRoleId(value: unknown): value is string {
  return typeof value === "string" && uuidPattern.test(value);
}

function version(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

export function rolePermissionKeys(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= 32 &&
    value.every(
      (key: unknown) =>
        typeof key === "string" && /^organization\.[a-z.]{1,70}$/u.test(key),
    )
  );
}

export const permissionGroups = [
  {
    title: "Workspace",
    permissions: [["organization.dashboard.read", "View the dashboard"]],
  },
  {
    title: "Team",
    permissions: [
      ["organization.members.read", "View teammates"],
      ["organization.members.manage", "Manage memberships"],
    ],
  },
  {
    title: "Roles & permissions",
    permissions: [
      ["organization.roles.read", "View roles"],
      ["organization.roles.create", "Create custom roles"],
      ["organization.roles.update", "Edit or disable roles"],
      ["organization.roles.assign", "Assign or remove roles"],
      ["organization.roles.system", "Manage protected system capabilities"],
    ],
  },
  {
    title: "Advanced reports",
    permissions: [["organization.reports.read", "View access reports"]],
  },
  {
    title: "Branches",
    permissions: [
      ["organization.branches.read", "View branches"],
      ["organization.branches.create", "Create branches"],
      ["organization.branches.archive", "Archive branches"],
    ],
  },
  {
    title: "Products & services",
    permissions: [
      ["organization.catalog.read", "View products and services"],
      ["organization.catalog.manage", "Create, edit and archive catalog items"],
    ],
  },
  {
    title: "Inventory",
    permissions: [
      ["organization.stock.read", "View balances and stock movements"],
      ["organization.stock.manage", "Receive, issue, and transfer stock"],
    ],
  },
  {
    title: "Audit logs",
    permissions: [
      ["organization.audit.export", "View and export access audit logs"],
      ["organization.audit.business.read", "View business activity"],
    ],
  },
] as const;

export type Role = {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  isActive: boolean;
  version: number;
  editable: boolean;
  assignable: boolean;
  permissionKeys: string[];
};

export type RoleMember = {
  id: string;
  name: string;
  version: number;
  assigned: boolean;
};

export type RoleWorkspace = {
  roles: Role[];
  members: RoleMember[];
  selectedRole: Role | null;
  rolesNext: string | null;
  membersNext: string | null;
  delegableKeys: string[];
  canCreate: boolean;
  writesEnabled: boolean;
};

function role(value: unknown): value is Role {
  return (
    isRecord(value) &&
    isRoleId(value.id) &&
    typeof value.name === "string" &&
    value.name.length <= 120 &&
    (value.description === null ||
      (typeof value.description === "string" &&
        value.description.length <= 500)) &&
    typeof value.isSystem === "boolean" &&
    typeof value.isActive === "boolean" &&
    version(value.version) &&
    typeof value.editable === "boolean" &&
    typeof value.assignable === "boolean" &&
    rolePermissionKeys(value.permissionKeys)
  );
}

function member(value: unknown): value is RoleMember {
  return (
    isRecord(value) &&
    isRoleId(value.id) &&
    typeof value.name === "string" &&
    value.name.length <= 160 &&
    version(value.version) &&
    typeof value.assigned === "boolean"
  );
}

export function parseRoleWorkspace(value: unknown): RoleWorkspace | null {
  if (
    !isRecord(value) ||
    !Array.isArray(value.roles) ||
    value.roles.length > 25 ||
    !value.roles.every(role) ||
    !Array.isArray(value.members) ||
    value.members.length > 25 ||
    !value.members.every(member) ||
    !(value.selectedRole === null || role(value.selectedRole)) ||
    !(value.rolesNext === null || isRoleId(value.rolesNext)) ||
    !(value.membersNext === null || isRoleId(value.membersNext)) ||
    !rolePermissionKeys(value.delegableKeys) ||
    typeof value.canCreate !== "boolean" ||
    typeof value.writesEnabled !== "boolean"
  )
    return null;
  return {
    roles: value.roles,
    members: value.members,
    selectedRole: value.selectedRole,
    rolesNext: value.rolesNext,
    membersNext: value.membersNext,
    delegableKeys: value.delegableKeys,
    canCreate: value.canCreate,
    writesEnabled: value.writesEnabled,
  };
}
