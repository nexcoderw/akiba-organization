import { useId, type ReactNode } from "react";
import { Button } from "@/components/shared/button";
import { Icon } from "@/components/shared/icon";
import { IconButton } from "@/components/shared/icon-button";
import type { TeamInvitation, TeamMember } from "@/lib/team/contracts";
import styles from "./team-member-card.module.css";

export const memberLabels: Record<TeamMember["status"], string> = {
  ACTIVE: "Active",
  PENDING: "Pending",
  SUSPENDED: "Suspended",
  REVOKED: "Revoked",
  DIRECTORY_ONLY: "No portal access",
};

export const invitationLabels: Record<TeamInvitation["status"], string> = {
  queued: "Queued",
  sent: "Sent",
  delivery_unconfirmed: "Delivery unconfirmed",
  accepted: "Accepted",
  revoked: "Revoked",
  expired: "Expired",
};

const invitationDateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Kigali",
});

function PersonCard({
  name,
  email,
  status,
  statusLabel,
  children,
  footer,
}: {
  name: string;
  email: string;
  status: string;
  statusLabel: string;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  const heading = useId();
  const initials = name
    .trim()
    .split(/\s+/u)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join("")
    .toUpperCase();

  return (
    <article className={styles.card} aria-labelledby={heading}>
      <div className={styles.top}>
        <span className={styles.avatar} aria-hidden="true">
          {initials || <Icon name="user" />}
        </span>
        <span className={styles.status} data-status={status}>
          <span aria-hidden="true" />
          {statusLabel}
        </span>
      </div>
      <div className={styles.identity}>
        <h2 id={heading}>{name}</h2>
        <p>{email}</p>
        {children}
      </div>
      {footer && <div className={styles.footer}>{footer}</div>}
    </article>
  );
}

export function TeamMemberCard({
  member,
  isCurrentMember,
  onDetails,
  onEdit,
  onRemove,
  onInvite,
}: {
  member: TeamMember;
  isCurrentMember: boolean;
  onDetails: (trigger: HTMLButtonElement) => void;
  onEdit?: (trigger: HTMLButtonElement) => void;
  onRemove?: (trigger: HTMLButtonElement) => void;
  onInvite?: (trigger: HTMLButtonElement) => void;
}) {
  return (
    <PersonCard
      name={member.displayName}
      email={member.email}
      status={member.status.toLowerCase()}
      statusLabel={memberLabels[member.status]}
      footer={
        <>
          <Button
            variant="ghost"
            size="sm"
            className={styles.details}
            aria-haspopup="dialog"
            aria-label={`View details for ${member.displayName}`}
            onClick={(event) => onDetails(event.currentTarget)}
          >
            View details
          </Button>
          {(onEdit || onRemove || onInvite) && (
            <div className={styles.actions}>
              {onInvite && (
                <IconButton
                  icon="email"
                  label={`Invite ${member.displayName} to the portal`}
                  aria-haspopup="dialog"
                  onClick={(event) => onInvite(event.currentTarget)}
                />
              )}
              {onEdit && (
                <IconButton
                  icon="edit"
                  label={`Edit ${member.displayName}`}
                  aria-haspopup="dialog"
                  onClick={(event) => onEdit(event.currentTarget)}
                />
              )}
              {onRemove && (
                <IconButton
                  icon="delete"
                  className={styles.remove}
                  label={`Remove ${member.displayName} from the team`}
                  aria-haspopup="dialog"
                  onClick={(event) => onRemove(event.currentTarget)}
                />
              )}
            </div>
          )}
        </>
      }
    >
      {(member.isOwner || isCurrentMember) && (
        <div className={styles.labels}>
          {member.isOwner && <span>Owner</span>}
          {isCurrentMember && <span>You</span>}
        </div>
      )}
    </PersonCard>
  );
}

export function TeamInvitationCard({
  invitation,
  onRevoke,
}: {
  invitation: TeamInvitation;
  onRevoke: (trigger: HTMLButtonElement) => void;
}) {
  const { status, acceptedAt, expiresAt } = invitation;
  const canRevoke =
    status === "queued" ||
    status === "sent" ||
    status === "delivery_unconfirmed";
  const date = acceptedAt ?? (status === "revoked" ? null : expiresAt);
  const dateLabel = acceptedAt
    ? "Accepted"
    : status === "expired"
      ? "Expired"
      : "Expires";

  return (
    <PersonCard
      name={invitation.displayName}
      email={invitation.email}
      status={status}
      statusLabel={invitationLabels[status]}
      footer={
        canRevoke ? (
          <Button
            variant="ghost"
            size="sm"
            className={styles.details}
            icon={<Icon name="lock" />}
            aria-haspopup="dialog"
            aria-label={`Revoke invitation for ${invitation.displayName}`}
            onClick={(event) => onRevoke(event.currentTarget)}
          >
            Revoke invitation
          </Button>
        ) : undefined
      }
    >
      {date && (
        <dl className={styles.timeline}>
          <dt>{dateLabel} · Kigali time</dt>
          <dd>
            <time dateTime={date}>
              {invitationDateFormat.format(new Date(date))}
            </time>
          </dd>
        </dl>
      )}
    </PersonCard>
  );
}
