"use client";

import { useId, useState } from "react";
import { Button } from "@/components/shared/button";
import { Dialog } from "@/components/shared/dialog";
import { Icon } from "@/components/shared/icon";
import { Input } from "@/components/shared/input";
import type { Role } from "@/lib/roles/contracts";
import { RoleFields, RoleForm } from "./role-form";
import styles from "./role-delete-dialog.module.css";

export function RoleDeleteDialog({
  role,
  returnFocus,
  onClose,
  onDeleted,
}: {
  role: Role;
  returnFocus?: HTMLElement | null;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const id = useId();
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const matches = confirmation === role.name;

  return (
    <Dialog
      title="Delete role"
      returnFocus={returnFocus}
      onClose={onClose}
      dismissible={!pending}
      footer={
        <div className={styles.actions}>
          <Button
            variant="secondary"
            icon={<Icon name="close" />}
            disabled={pending}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            type="submit"
            form={id}
            icon={<Icon name="delete" />}
            disabled={!matches}
            pending={pending}
            loadingLabel="Deleting role"
          >
            Delete role
          </Button>
        </div>
      }
    >
      <RoleForm
        id={id}
        successMessage="Role deleted."
        validate={(data) =>
          data.get("confirmation") === role.name
            ? null
            : "Type the exact role name to confirm deletion."
        }
        onSaved={onDeleted}
        onPendingChange={setPending}
      >
        <p className={styles.warning}>
          Deleting <strong>{role.name}</strong> removes the access this role
          grants to teammates. The change will appear in the audit log.
        </p>
        <RoleFields role={role} action="delete" />
        <Input
          id={`${id}-confirmation`}
          name="confirmation"
          label="Type the role name to confirm"
          hint="Match the name exactly, including capitalization."
          placeholder={role.name}
          value={confirmation}
          onChange={(event) => setConfirmation(event.currentTarget.value)}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={120}
          disabled={pending}
          data-autofocus
          required
        />
      </RoleForm>
    </Dialog>
  );
}
