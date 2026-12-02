import { isRecord } from "../auth/contracts";
import { isRoleId } from "../roles/contracts";

export const memberStatuses = [
  "PENDING",
  "DIRECTORY_ONLY",
  "ACTIVE",
  "SUSPENDED",
  "REVOKED",
] as const;
export type MembershipChange = Exclude<
  (typeof memberStatuses)[number],
  "PENDING" | "DIRECTORY_ONLY"
>;

export const invitationStatuses = [
  "queued",
  "sent",
  "delivery_unconfirmed",
  "accepted",
  "revoked",
  "expired",
] as const;

export interface TeamMember {
  id: string;
  displayName: string;
  email: string;
  status: (typeof memberStatuses)[number];
  version: number;
  isOwner: boolean;
  phoneNumber: string | null;
  hasPhoto: boolean;
}

export interface TeamInvitation {
  id: string;
  displayName: string;
  email: string;
  status: (typeof invitationStatuses)[number];
  expiresAt: string;
  acceptedAt: string | null;
}

export interface TeamPage<T> {
  items: T[];
  next: string | null;
}

export type TeamRead<T> =
  | { kind: "ready"; page: TeamPage<T> }
  | { kind: "signed-out" | "denied" | "unavailable" };

export type TeamMutationResult =
  | { kind: "success" | "warning" | "error"; message: string }
  | { kind: "stale"; message: string };

function matches<T extends string>(
  values: readonly T[],
  value: unknown,
): value is T {
  return values.some((candidate) => candidate === value);
}

export function isMembershipChange(value: unknown): value is MembershipChange {
  return value === "ACTIVE" || value === "SUSPENDED" || value === "REVOKED";
}

function isText(value: unknown, maximum: number): value is string {
  return (
    typeof value === "string" && value.length > 0 && value.length <= maximum
  );
}

function isDate(value: unknown): value is string {
  return isText(value, 40) && Number.isFinite(Date.parse(value));
}

export function isTeamPhone(value: unknown): value is string {
  return typeof value === "string" && /^[+][1-9][0-9]{6,14}$/u.test(value);
}

export function parseTeamMember(value: unknown): TeamMember | null {
  if (
    !isRecord(value) ||
    !isRoleId(value.id) ||
    !isText(value.displayName, 160) ||
    !isText(value.email, 254) ||
    !matches(memberStatuses, value.status) ||
    typeof value.isOwner !== "boolean" ||
    typeof value.hasPhoto !== "boolean" ||
    !(value.phoneNumber === null || isTeamPhone(value.phoneNumber)) ||
    typeof value.version !== "number" ||
    !Number.isSafeInteger(value.version) ||
    value.version < 1
  )
    return null;
  const {
    id,
    displayName,
    email,
    status,
    version,
    isOwner,
    phoneNumber,
    hasPhoto,
  } = value;
  return {
    id,
    displayName,
    email,
    status,
    version,
    isOwner,
    phoneNumber,
    hasPhoto,
  };
}

export function parseTeamInvitation(value: unknown): TeamInvitation | null {
  if (
    !isRecord(value) ||
    !isRoleId(value.id) ||
    !isText(value.displayName, 160) ||
    !isText(value.email, 254) ||
    !matches(invitationStatuses, value.status) ||
    !isDate(value.expiresAt) ||
    !(value.acceptedAt === null || isDate(value.acceptedAt))
  )
    return null;
  const { id, displayName, email, status, expiresAt, acceptedAt } = value;
  return { id, displayName, email, status, expiresAt, acceptedAt };
}

export function parseTeamPage<T>(
  value: unknown,
  parseItem: (item: unknown) => T | null,
): TeamPage<T> | null {
  if (
    !isRecord(value) ||
    !Array.isArray(value.items) ||
    value.items.length > 25 ||
    !(value.next === null || isRoleId(value.next))
  )
    return null;
  const items: T[] = [];
  for (const raw of value.items) {
    const item = parseItem(raw);
    if (item === null) return null;
    items.push(item);
  }
  return { items, next: value.next };
}
