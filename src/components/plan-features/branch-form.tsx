"use client";

import { useState, type ReactNode } from "react";
import { Form } from "@/components/shared/form";
import { submitBranch } from "@/lib/plan-features/actions";
import styles from "./branch-form.module.css";

export function BranchForm({ children }: { children: ReactNode }) {
  const [result, setResult] = useState<{ error: string | null } | null>(null);

  async function submit(data: FormData) {
    setResult(null);
    setResult({ error: await submitBranch(data) });
  }

  return (
    <Form className={styles.form} onSubmitAction={submit}>
      {children}
      {result && (
        <p
          className={result.error ? styles.error : undefined}
          role={result.error ? "alert" : "status"}
        >
          {result.error ?? "Branch changes saved."}
        </p>
      )}
    </Form>
  );
}
