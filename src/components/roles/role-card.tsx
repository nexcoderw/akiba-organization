import { Icon } from "@/components/shared/icon";
import type { Role } from "@/lib/roles/contracts";
import styles from "./role-card.module.css";

export function roleStatus(role: Role) {
  return role.isSystem ? "Protected" : role.isActive ? "Active" : "Disabled";
}

export function RoleCard({
  role,
  onOpen,
}: {
  role: Role;
  onOpen: (trigger: HTMLButtonElement) => void;
}) {
  const nameId = `role-${role.id}-name`;
  return (
    <article className={styles.card} aria-labelledby={nameId}>
      <div className={styles.top}>
        <span className={styles.icon}>
          <Icon name={role.isSystem ? "lock" : "key"} />
        </span>
        <span className={styles.badge} data-active={role.isActive}>
          {roleStatus(role)}
        </span>
      </div>
      <div className={styles.identity}>
        <h2 id={nameId}>
          <button
            type="button"
            className={styles.open}
            aria-haspopup="dialog"
            onClick={(event) => onOpen(event.currentTarget)}
          >
            {role.name}
          </button>
        </h2>
        <p>{role.description ?? "No description added."}</p>
      </div>
      <span className={styles.cue} aria-hidden="true">
        Details <Icon name="arrow-right" size={16} />
      </span>
    </article>
  );
}
