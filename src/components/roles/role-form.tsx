"use client";

import { useState, type ReactNode } from "react";
import { Form } from "@/components/shared/form";
import { changeOrganizationRole } from "@/lib/roles/actions";
import styles from "./role-form.module.css";

export function RoleForm({ children }: { children: ReactNode }) {
  const [result, setResult] = useState<{ error: string | null } | null>(null);

  async function submit(data: FormData) {
    setResult(null);
    setResult({ error: await changeOrganizationRole(data) });
  }

  return (
    <Form className={styles.form} onSubmitAction={submit}>
      {children}
      {result && (
        <p
          className={result.error ? styles.error : undefined}
          role={result.error ? "alert" : "status"}
        >
          {result.error ?? "Role changes saved."}
        </p>
      )}
    </Form>
  );
}
