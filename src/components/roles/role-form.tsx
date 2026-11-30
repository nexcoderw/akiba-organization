"use client";

import { useId, useState, type ReactNode } from "react";
import { Button } from "@/components/shared/button";
import { Dialog } from "@/components/shared/dialog";
import { Form } from "@/components/shared/form";
import { Icon } from "@/components/shared/icon";
import { Input } from "@/components/shared/input";
import { Textarea } from "@/components/shared/textarea";
import { useToast } from "@/components/shared/toast";
import { changeOrganizationRole } from "@/lib/roles/actions";
import type { Role } from "@/lib/roles/contracts";
import styles from "./role-form.module.css";

export function RoleForm({
  id,
  children,
  successMessage,
  onSaved,
  onPendingChange,
}: {
  id?: string;
  children: ReactNode;
  successMessage: string;
  onSaved?: () => void;
  onPendingChange?: (pending: boolean) => void;
}) {
  const toast = useToast();
  async function submit(data: FormData) {
    onPendingChange?.(true);
    try {
      const error = await changeOrganizationRole(data);
      if (error) {
        toast.error(error);
        return;
      }
      toast.success(successMessage);
      onSaved?.();
    } catch {
      toast.error(
        "We couldn’t confirm the change. Refresh to check its status.",
      );
    } finally {
      onPendingChange?.(false);
    }
  }

  return (
    <Form id={id} className={styles.form} onSubmitAction={submit}>
      {children}
    </Form>
  );
}

export function RoleEditorDialog({
  role,
  returnFocus,
  onClose,
  onSaved,
}: {
  role?: Role;
  returnFocus?: HTMLElement | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const id = useId();
  const [pending, setPending] = useState(false);
  return (
    <Dialog
      title={role ? "Edit role" : "Create role"}
      returnFocus={returnFocus}
      onClose={onClose}
      dismissible={!pending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={id}
            pending={pending}
            loadingLabel={role ? "Saving role" : "Creating role"}
          >
            {role ? "Save changes" : "Create role"}
          </Button>
        </>
      }
    >
      <RoleForm
        id={id}
        successMessage={role ? "Role updated." : "Role created."}
        onSaved={onSaved}
        onPendingChange={setPending}
      >
        {role ? (
          <RoleFields role={role} action="update" />
        ) : (
          <input type="hidden" name="action" value="create" />
        )}
        <Input
          id={`${id}-name`}
          name="name"
          label="Role name"
          placeholder="e.g. Team lead"
          defaultValue={role?.name}
          maxLength={120}
          data-autofocus
          required
        />
        {!role && (
          <Input
            id={`${id}-key`}
            name="key"
            label="Role identifier"
            icon={<Icon name="key" />}
            placeholder="e.g. team-lead"
            hint="Use lowercase letters, numbers, and single hyphens."
            pattern="[a-z][a-z0-9]*(?:-[a-z0-9]+)*"
            maxLength={56}
            required
          />
        )}
        <Textarea
          id={`${id}-description`}
          name="description"
          label="Description"
          placeholder="Describe what this role is for"
          defaultValue={role?.description ?? ""}
          maxLength={500}
        />
      </RoleForm>
    </Dialog>
  );
}

export function RoleFields({
  role,
  action,
}: {
  role: Role;
  action: "update" | "delete" | "assignments";
}) {
  return (
    <>
      <input type="hidden" name="action" value={action} />
      <input type="hidden" name="roleId" value={role.id} />
      <input type="hidden" name="version" value={role.version} />
    </>
  );
}
