import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "@/components/shared/button";
import { Dialog } from "@/components/shared/dialog";
import { Form } from "@/components/shared/form";
import { Icon } from "@/components/shared/icon";
import { useToast } from "@/components/shared/toast";
import { changeTeam } from "@/lib/team/actions";
import type { TeamMember } from "@/lib/team/contracts";
import { memberLabels } from "./team-member-card";
import styles from "./team-member-dialog.module.css";

export type TeamMemberDialogIntent = {
  kind: "member-details" | "member-edit" | "member-remove";
  member: TeamMember;
};

const accessDescriptions: Record<TeamMember["status"], string> = {
  ACTIVE: "This membership is enabled.",
  PENDING: "This membership is awaiting activation.",
  SUSPENDED: "Sign-in is blocked until access is restored.",
  REVOKED: "This membership no longer grants access.",
};

function MemberDetails({ member }: { member: TeamMember }) {
  return (
    <div className={styles.details}>
      <div className={styles.hero}>
        <span className={styles.heroMark}>
          <Icon name={member.isOwner ? "key" : "user"} size={28} />
        </span>
        <div className={styles.heroIdentity}>
          <h3>{member.displayName}</h3>
          <p>{member.email}</p>
        </div>
      </div>
      <dl className={styles.access}>
        <div>
          <dt>Membership</dt>
          <dd className={styles.membership}>
            <Icon name={member.isOwner ? "key" : "team"} size={18} />
            {member.isOwner ? "Organization owner" : "Team member"}
          </dd>
        </div>
        <div>
          <dt>Workspace access</dt>
          <dd>
            <span className={styles.badge} data-status={member.status}>
              {memberLabels[member.status]}
            </span>
            <p className={styles.accessDescription}>
              {accessDescriptions[member.status]}
            </p>
          </dd>
        </div>
      </dl>
    </div>
  );
}

export function TeamMemberDialog({
  intent,
  returnFocus,
  onClose,
}: {
  intent: TeamMemberDialogIntent;
  returnFocus: HTMLElement;
  onClose: () => void;
}) {
  const id = useId();
  const toast = useToast();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const { kind, member } = intent;
  const readOnly = kind === "member-details";
  const remove = kind === "member-remove";
  const restore = member.status === "SUSPENDED";
  const status = remove ? "REVOKED" : restore ? "ACTIVE" : "SUSPENDED";
  const action = remove
    ? "Remove member"
    : restore
      ? "Restore access"
      : "Suspend access";

  return (
    <Dialog
      title={
        readOnly
          ? "Member details"
          : remove
            ? "Remove team member"
            : "Edit member access"
      }
      size={readOnly ? "large" : "medium"}
      returnFocus={returnFocus}
      onClose={onClose}
      dismissible={!pending}
      footer={
        <div className={styles.footer}>
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={pending}
            data-autofocus={readOnly || remove ? true : undefined}
          >
            {readOnly ? "Close" : "Cancel"}
          </Button>
          {!readOnly && (
            <Button
              type="submit"
              form={id}
              variant={remove ? "danger" : "primary"}
              icon={
                <Icon name={remove ? "delete" : restore ? "check" : "lock"} />
              }
              pending={pending}
              loadingLabel="Updating member access"
            >
              {action}
            </Button>
          )}
        </div>
      }
    >
      {readOnly ? (
        <MemberDetails member={member} />
      ) : (
        <div className={styles.content}>
          <div className={styles.profile}>
            <span className={styles.avatar}>
              <Icon name={member.isOwner ? "key" : "user"} />
            </span>
            <div>
              <h3>{member.displayName}</h3>
              <p>{member.email}</p>
            </div>
          </div>
          <dl className={styles.facts}>
            <div>
              <dt>Membership</dt>
              <dd>{member.isOwner ? "Owner" : "Team member"}</dd>
            </div>
            <div>
              <dt>Access status</dt>
              <dd>{memberLabels[member.status]}</dd>
            </div>
          </dl>
          <Form
            id={id}
            onSubmitAction={async (data) => {
              setPending(true);
              try {
                const result = await changeTeam(data);
                if (result.kind === "error") {
                  toast.error(result.message);
                  return;
                }
                if (result.kind === "success")
                  toast.success(
                    remove ? "Team member removed." : result.message,
                  );
                else {
                  toast.warning(result.message);
                  router.refresh();
                }
                onClose();
              } catch {
                toast.warning(
                  "We couldn’t confirm the change. Review the member’s current access.",
                );
                router.refresh();
                onClose();
              } finally {
                setPending(false);
              }
            }}
          >
            <input type="hidden" name="kind" value="status" />
            <input type="hidden" name="id" value={member.id} />
            <input type="hidden" name="version" value={member.version} />
            <input type="hidden" name="status" value={status} />
            <p className={styles.explanation} data-danger={remove || undefined}>
              {remove
                ? "Removing this member ends their current sessions and permanently revokes their access to this organization."
                : restore
                  ? "Restoring access lets this teammate sign in again."
                  : "Suspending access ends current sessions and blocks sign-in until access is restored."}
            </p>
          </Form>
          {kind === "member-edit" && !pending && (
            <Link className={styles.roles} href="/roles" prefetch={false}>
              Manage role assignments <Icon name="arrow-right" />
            </Link>
          )}
        </div>
      )}
    </Dialog>
  );
}
