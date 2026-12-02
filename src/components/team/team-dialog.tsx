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
import type { TeamInvitation, TeamMember } from "@/lib/team/contracts";
import styles from "./team-dialog.module.css";

export type TeamDialogIntent =
  | { kind: "add" }
  | { kind: "invite"; employee?: TeamMember }
  | { kind: "edit-employee"; employee: TeamMember }
  | { kind: "revoke"; invitation: TeamInvitation };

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
  const [roles, setRoles] = useState<SelectOption[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [roleState, setRoleState] = useState("loading");
  const [roleBusy, setRoleBusy] = useState(false);
  const [inviteOnAdd, setInviteOnAdd] = useState(false);
  const invite =
    intent.kind === "invite" || (intent.kind === "add" && inviteOnAdd);
  const revoke = intent.kind === "revoke";
  const editEmployee = intent.kind === "edit-employee";
  const employee =
    intent.kind === "invite" || intent.kind === "edit-employee"
      ? intent.employee
      : undefined;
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

  const title =
    intent.kind === "add"
      ? "Add team member"
      : intent.kind === "edit-employee"
        ? "Edit employee"
        : invite
          ? "Invite a teammate"
          : "Revoke invitation";
  const action = revoke
    ? "Revoke invitation"
    : invite
      ? "Send invitation"
      : intent.kind === "add"
        ? "Save employee"
        : "Save changes";
  const cancel = (
    <Button
      variant="secondary"
      size="sm"
      icon={<Icon name="close" />}
      disabled={pending}
      onClick={onClose}
    >
      Cancel
    </Button>
  );

  return (
    <Dialog
      title={title}
      description={
        invite
          ? "Choose the role your teammate will receive when they accept."
          : intent.kind === "add"
            ? "Save an employee in the team roster. You can invite them later."
            : undefined
      }
      returnFocus={returnFocus}
      dismissible={!pending}
      onClose={onClose}
      footerTone="surface"
      footer={
        <div
          className={styles.footer}
          data-paired={intent.kind === "add" || editEmployee || undefined}
        >
          {!editEmployee && cancel}
          <Button
            type="submit"
            form={id}
            size="sm"
            variant={revoke ? "danger" : "primary"}
            icon={<Icon name={revoke ? "lock" : invite ? "email" : "check"} />}
            pending={pending}
            disabled={invite && (roleState !== "ready" || roles.length === 0)}
          >
            {action}
          </Button>
          {editEmployee && cancel}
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
            else if (intent.kind === "add" && result.kind === "success")
              router.replace("/team", { scroll: false });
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
        <input
          type="hidden"
          name="kind"
          value={
            invite
              ? "invite"
              : intent.kind === "add"
                ? "add-employee"
                : intent.kind
          }
        />
        {intent.kind !== "revoke" ? (
          <>
            {intent.kind === "edit-employee" && (
              <>
                <input type="hidden" name="id" value={intent.employee.id} />
                <input
                  type="hidden"
                  name="version"
                  value={intent.employee.version}
                />
              </>
            )}
            {intent.kind === "invite" && employee && (
              <input type="hidden" name="employeeId" value={employee.id} />
            )}
            <Input
              id={`${id}-name`}
              name="displayName"
              label="Full name"
              placeholder="e.g. Aline Uwase"
              maxLength={160}
              autoComplete="off"
              defaultValue={employee?.displayName}
              readOnly={intent.kind === "invite" && Boolean(employee)}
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
              defaultValue={employee?.email}
              readOnly={Boolean(employee)}
              disabled={pending}
              required
            />
            <Input
              id={`${id}-phone`}
              name="phoneNumber"
              label="Phone number (optional)"
              type="tel"
              autoComplete="off"
              maxLength={16}
              pattern="[+][1-9][0-9]{6,14}"
              placeholder="+250788123456"
              hint="Use international format, starting with +."
              defaultValue={employee?.phoneNumber ?? undefined}
              readOnly={intent.kind === "invite" && Boolean(employee)}
              disabled={pending}
            />
            {intent.kind === "add" && (
              <label className={styles.inviteCard}>
                <span className={styles.inviteIcon} aria-hidden="true">
                  <Icon name="email" />
                </span>
                <span className={styles.inviteCopy}>
                  <strong id={`${id}-invite-label`}>
                    Send a portal invitation now
                  </strong>
                  <span id={`${id}-invite-hint`}>
                    {inviteOnAdd
                      ? "Access starts after the employee accepts."
                      : "Leave unchecked to save the employee without portal access."}
                  </span>
                </span>
                <span className={styles.inviteControl}>
                  <input
                    type="checkbox"
                    aria-labelledby={`${id}-invite-label`}
                    aria-describedby={`${id}-invite-hint`}
                    checked={inviteOnAdd}
                    onChange={(event) => setInviteOnAdd(event.target.checked)}
                    disabled={pending}
                  />
                  <Icon name="check" className={styles.inviteCheck} />
                </span>
              </label>
            )}
            {invite && (
              <>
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
                    Your plan does not include custom roles for team
                    invitations.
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
