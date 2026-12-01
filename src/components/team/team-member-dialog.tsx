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

function MemberDetails({ member }: { member: TeamMember }) {
  return (
    <>
      <div className={styles.identity}>
        <h3>{member.displayName}</h3>
        <p>{member.email}</p>
      </div>
      <dl className={styles.access}>
        <div>
          <dt>Membership</dt>
          <dd>{member.isOwner ? "Organization owner" : "Team member"}</dd>
        </div>
        <div>
          <dt>Workspace access</dt>
          <dd>{memberLabels[member.status]}</dd>
        </div>
      </dl>
    </>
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
      closeIcon="close-circle"
      returnFocus={returnFocus}
      onClose={onClose}
      dismissible={!pending}
      footerTone="surface"
      footer={
        readOnly ? undefined : (
          <div className={styles.footer}>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              disabled={pending}
              data-autofocus={remove || undefined}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form={id}
              variant="secondary"
              size="sm"
              className={remove ? styles.removeAction : undefined}
              icon={
                <Icon name={remove ? "delete" : restore ? "check" : "lock"} />
              }
              pending={pending}
              loadingLabel="Updating member access"
            >
              {action}
            </Button>
          </div>
        )
      }
    >
      <div className={styles.details}>
        <MemberDetails member={member} />
        {!readOnly && (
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
        )}
        {kind === "member-edit" && !pending && (
          <Link className={styles.roles} href="/roles" prefetch={false}>
            Manage role assignments <Icon name="arrow-right" />
          </Link>
        )}
      </div>
    </Dialog>
  );
}
