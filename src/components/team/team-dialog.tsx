"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/shared/button";
import { Dialog } from "@/components/shared/dialog";
import { Form } from "@/components/shared/form";
import { Icon } from "@/components/shared/icon";
import { Input } from "@/components/shared/input";
import { Select, type SelectOption } from "@/components/shared/select";
import { useToast } from "@/components/shared/toast";
import { changeTeam, loadTeamRoleOptions } from "@/lib/team/actions";
import type {
  MembershipChange,
  TeamInvitation,
  TeamMember,
} from "@/lib/team/contracts";
import styles from "./team-dialog.module.css";

export type TeamDialogIntent =
  | { kind: "invite" }
  | { kind: "status"; member: TeamMember }
  | { kind: "revoke"; invitation: TeamInvitation };

const statusOptions = {
  ACTIVE: {
    label: "Restore access",
    detail: "The teammate will be able to sign in again.",
  },
  SUSPENDED: {
    label: "Suspend access",
    detail:
      "This ends current sessions and blocks sign-in until access is restored.",
  },
  REVOKED: {
    label: "Revoke access",
    detail:
      "This ends current sessions and permanently removes the membership’s access.",
  },
} as const;

export function TeamDialog({
  intent,
  returnFocus,
  onClose,
}: {
  intent: TeamDialogIntent;
  returnFocus: HTMLElement;
  onClose: () => void;
}) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<MembershipChange>();
  const [roles, setRoles] = useState<SelectOption[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [roleState, setRoleState] = useState("loading");
  const [roleBusy, setRoleBusy] = useState(false);
  const invite = intent.kind === "invite";
  const lock = useRef(false);

  useEffect(() => {
    if (!invite) return;
    let active = true;
    async function load() {
      try {
        const result = await loadTeamRoleOptions();
        if (!active) return;
        setRoleState(result.kind);
        if (result.kind === "ready") {
          setRoles(result.roles);
          setNext(result.next);
        }
      } catch {
        if (active) setRoleState("unavailable");
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [invite]);

  async function loadRoles(after?: string) {
    if (lock.current) return;
    lock.current = true;
    setRoleBusy(true);
    try {
      const result = await loadTeamRoleOptions(after);
      if (result.kind === "ready") {
        setRoleState(result.kind);
        setRoles((current) =>
          after
            ? [
                ...current,
                ...result.roles.filter(
                  (role) => !current.some(({ value }) => value === role.value),
                ),
              ]
            : result.roles,
        );
        setNext(result.next);
      } else {
        setRoleState(result.kind);
        setRoles([]);
        setNext(null);
      }
    } catch {
      toast.error("We couldn’t load roles. Try again.");
    } finally {
      lock.current = false;
      setRoleBusy(false);
    }
  }

  const title = invite
    ? "Invite a teammate"
    : intent.kind === "status"
      ? "Manage access"
      : "Revoke invitation";
  const danger = intent.kind === "revoke" || status === "REVOKED";
  const submitLabel = invite
    ? "Send invitation"
    : intent.kind === "revoke"
      ? "Revoke invitation"
      : status
        ? statusOptions[status].label
        : "Update access";

  return (
    <Dialog
      title={title}
      description={
        invite
          ? "Choose the role your teammate will receive when they accept."
          : undefined
      }
      returnFocus={returnFocus}
      dismissible={!pending}
      onClose={onClose}
      footer={
        <div className={styles.footer}>
          <Button variant="secondary" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={id}
            variant={danger ? "danger" : "primary"}
            icon={<Icon name={invite ? "email" : danger ? "lock" : "check"} />}
            pending={pending}
            disabled={
              (invite && (roleState !== "ready" || roles.length === 0)) ||
              (intent.kind === "status" && !status)
            }
          >
            {submitLabel}
          </Button>
        </div>
      }
    >
      <Form
        id={id}
        className={styles.form}
        onSubmitAction={async (data) => {
          setPending(true);
          try {
            const result = await changeTeam(data);
            if (result.kind === "error") {
              toast.error(result.message);
              return;
            }
            if (result.kind === "success") toast.success(result.message);
            else toast.warning(result.message);
            if (result.kind === "stale") router.refresh();
            onClose();
            if (invite && result.kind !== "stale")
              router.replace("/team?tab=invitations", { scroll: false });
          } catch {
            toast.warning(
              "We couldn’t confirm the change. Review the team before trying again.",
            );
            router.refresh();
            onClose();
          } finally {
            setPending(false);
          }
        }}
      >
        <input type="hidden" name="kind" value={intent.kind} />
        {intent.kind === "invite" ? (
          <>
            <Input
              id={`${id}-name`}
              name="displayName"
              label="Full name"
              placeholder="e.g. Aline Uwase"
              maxLength={160}
              autoComplete="off"
              disabled={pending}
              required
              data-autofocus
            />
            <Input
              id={`${id}-email`}
              name="email"
              type="email"
              label="Email address"
              placeholder="name@example.com"
              maxLength={254}
              autoComplete="off"
              disabled={pending}
              required
            />
            <Select
              id={`${id}-role`}
              name="roleId"
              label="Role"
              options={roles}
              disabled={pending || roles.length === 0}
              required
            />
            {roleState === "loading" && (
              <p className={styles.hint} role="status">
                Loading roles…
              </p>
            )}
            {roleState === "paused" && (
              <p className={styles.hint}>
                Team invitations are currently paused.
              </p>
            )}
            {roleState === "locked" && (
              <p className={styles.hint}>
                Your plan does not include custom roles for team invitations.
              </p>
            )}
            {roleState === "denied" && (
              <p className={styles.hint}>
                Your account cannot select roles for invitations.
              </p>
            )}
            {(roleState === "unavailable" ||
              roleState === "not-found" ||
              roleState === "signed-out") && (
              <div className={styles.roleNotice}>
                <p className={styles.hint}>We couldn’t load roles.</p>
                <Button
                  size="sm"
                  variant="secondary"
                  pending={roleBusy}
                  onClick={() => loadRoles()}
                >
                  Try again
                </Button>
              </div>
            )}
            {roleState === "ready" && roles.length === 0 && !next && (
              <p className={styles.hint}>
                Create an active custom role in{" "}
                <Link href="/roles" prefetch={false}>
                  Roles &amp; permissions
                </Link>{" "}
                before inviting a teammate.
              </p>
            )}
            {next && (
              <Button
                size="sm"
                variant="secondary"
                pending={roleBusy}
                disabled={pending}
                onClick={() => loadRoles(next)}
              >
                Load more roles
              </Button>
            )}
          </>
        ) : intent.kind === "status" ? (
          <>
            <input type="hidden" name="id" value={intent.member.id} />
            <input type="hidden" name="version" value={intent.member.version} />
            <div className={styles.subject}>
              <strong>{intent.member.displayName}</strong>
              <span>{intent.member.email}</span>
            </div>
            <Select
              id={`${id}-status`}
              name="status"
              label="Access change"
              options={[
                intent.member.status === "ACTIVE"
                  ? { value: "SUSPENDED", label: statusOptions.SUSPENDED.label }
                  : { value: "ACTIVE", label: statusOptions.ACTIVE.label },
                { value: "REVOKED", label: statusOptions.REVOKED.label },
              ]}
              value={status ?? ""}
              onValueChange={(value) =>
                setStatus(
                  value === "ACTIVE" ||
                    value === "SUSPENDED" ||
                    value === "REVOKED"
                    ? value
                    : undefined,
                )
              }
              disabled={pending}
              required
            />
            {status && (
              <p className={styles.hint} role="status">
                {statusOptions[status].detail}
              </p>
            )}
          </>
        ) : (
          <>
            <input type="hidden" name="id" value={intent.invitation.id} />
            <div className={styles.subject}>
              <strong>{intent.invitation.displayName}</strong>
              <span>{intent.invitation.email}</span>
            </div>
            <p className={styles.hint}>
              Revoking this invitation invalidates the code sent to this
              invitee.
            </p>
          </>
        )}
      </Form>
    </Dialog>
  );
}
