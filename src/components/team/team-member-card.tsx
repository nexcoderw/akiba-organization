import { useId } from "react";
import { Button } from "@/components/shared/button";
import { Icon } from "@/components/shared/icon";
import { IconButton } from "@/components/shared/icon-button";
import type { TeamMember } from "@/lib/team/contracts";
import styles from "./team-member-card.module.css";

export const memberLabels: Record<TeamMember["status"], string> = {
  ACTIVE: "Active",
  PENDING: "Pending",
  SUSPENDED: "Suspended",
  REVOKED: "Revoked",
};

export function TeamMemberCard({
  member,
  isCurrentMember,
  onDetails,
  onEdit,
  onRemove,
}: {
  member: TeamMember;
  isCurrentMember: boolean;
  onDetails: (trigger: HTMLButtonElement) => void;
  onEdit?: (trigger: HTMLButtonElement) => void;
  onRemove?: (trigger: HTMLButtonElement) => void;
}) {
  const heading = useId();
  const initials = member.displayName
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
        <span className={styles.status} data-status={member.status}>
          <span aria-hidden="true" />
          {memberLabels[member.status]}
        </span>
      </div>
      <div className={styles.identity}>
        <h2 id={heading}>{member.displayName}</h2>
        <p>{member.email}</p>
        {(member.isOwner || isCurrentMember) && (
          <div className={styles.labels}>
            {member.isOwner && <span>Owner</span>}
            {isCurrentMember && <span>You</span>}
          </div>
        )}
      </div>
      <div className={styles.footer}>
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
        {(onEdit || onRemove) && (
          <div className={styles.actions}>
            {onEdit && (
              <IconButton
                icon="edit"
                label={`Edit access for ${member.displayName}`}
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
      </div>
    </article>
  );
}
