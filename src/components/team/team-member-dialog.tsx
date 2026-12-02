import Image from "next/image";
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
import { TeamMemberProfileForm } from "./team-member-profile-form";
import styles from "./team-member-dialog.module.css";

export type TeamMemberDialogIntent = {
  kind: "member-details" | "member-edit" | "member-remove";
  member: TeamMember;
};

function MemberDetails({ member }: { member: TeamMember }) {
  const [photoUnavailable, setPhotoUnavailable] = useState(false);
  return (
    <>
      <div className={styles.identity}>
        {member.hasPhoto && !photoUnavailable && (
          <Image
            src={`/api/organization/team-photo/${member.id}`}
            width={64}
            height={64}
            alt=""
            unoptimized
            onError={() => setPhotoUnavailable(true)}
            className={styles.photo}
          />
        )}
        <div>
          <h3>{member.displayName}</h3>
          <p>{member.email}</p>
        </div>
      </div>
      <dl className={styles.access}>
        <div>
          <dt>Membership</dt>
          <dd>
            {member.isOwner
              ? "Organization owner"
              : member.status === "DIRECTORY_ONLY"
                ? "Employee"
                : "Team member"}
          </dd>
        </div>
        <div>
          <dt>Workspace access</dt>
          <dd>{memberLabels[member.status]}</dd>
        </div>
        <div>
          <dt>Phone number</dt>
          <dd>{member.phoneNumber ?? "—"}</dd>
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
  const profileFormId = `${id}-profile`;
  const toast = useToast();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [profilePending, setProfilePending] = useState(false);
  const [profileDirty, setProfileDirty] = useState(false);
  const [version, setVersion] = useState(intent.member.version);
  const busy = pending || profilePending;
  const { kind, member } = intent;
  const readOnly = kind === "member-details";
  const edit = kind === "member-edit";
  const remove = kind === "member-remove";
  const directoryOnly = member.status === "DIRECTORY_ONLY";
  const restore = member.status === "SUSPENDED";
  const status = remove ? "REVOKED" : restore ? "ACTIVE" : "SUSPENDED";
  const action = remove
    ? directoryOnly
      ? "Remove employee"
      : "Remove member"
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
            : "Edit team member"
      }
      closeIcon="close-circle"
      returnFocus={returnFocus}
      onClose={onClose}
      dismissible={!busy}
      footerTone="surface"
      footer={
        readOnly ? undefined : (
          <div className={styles.footer} data-edit={edit || undefined}>
            {edit && (
              <Button
                type="submit"
                form={profileFormId}
                size="sm"
                icon={<Icon name="check" />}
                disabled={busy || !profileDirty}
              >
                Save changes
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              icon={<Icon name="close" />}
              onClick={onClose}
              disabled={busy}
              data-autofocus={remove || undefined}
            >
              Cancel
            </Button>
            {remove && (
              <Button
                type="submit"
                form={id}
                variant="secondary"
                size="sm"
                className={styles.removeAction}
                icon={<Icon name="delete" />}
                pending={pending}
                loadingLabel="Removing member"
              >
                {action}
              </Button>
            )}
          </div>
        )
      }
    >
      <div className={styles.details}>
        {!edit && <MemberDetails member={member} />}
        {edit && (
          <TeamMemberProfileForm
            member={member}
            formId={profileFormId}
            version={version}
            pending={busy}
            onPendingChange={setProfilePending}
            onDirtyChange={setProfileDirty}
            onPhotoSaved={() => setVersion((current) => current + 1)}
            onSaved={onClose}
            onStale={() => {
              router.refresh();
              onClose();
            }}
          />
        )}
        {!readOnly && (
          <Form
            id={id}
            onSubmitAction={async (data) => {
              if (busy) return;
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
            <input
              type="hidden"
              name="kind"
              value={directoryOnly ? "remove-employee" : "status"}
            />
            <input type="hidden" name="id" value={member.id} />
            <input type="hidden" name="version" value={version} />
            <input type="hidden" name="status" value={status} />
            <p className={styles.explanation} data-danger={remove || undefined}>
              {remove && directoryOnly
                ? "This removes the employee from the roster. Revoke any outstanding invitation before removing them."
                : remove
                  ? "Removing this member ends their current sessions and permanently revokes their access to this organization."
                  : restore
                    ? "Restoring access lets this teammate sign in again."
                    : "Suspending access ends current sessions and blocks sign-in until access is restored."}
            </p>
            {edit && (
              <Button
                type="submit"
                variant="ghost"
                size="sm"
                icon={<Icon name={restore ? "check" : "lock"} />}
                disabled={profilePending || profileDirty}
                pending={pending}
                loadingLabel="Updating member access"
              >
                {action}
              </Button>
            )}
          </Form>
        )}
        {edit && !busy && !profileDirty && (
          <Link className={styles.roles} href="/roles" prefetch={false}>
            Manage role assignments <Icon name="arrow-right" />
          </Link>
        )}
      </div>
    </Dialog>
  );
}
