"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/shared/button";
import { Form } from "@/components/shared/form";
import { Icon } from "@/components/shared/icon";
import { Input } from "@/components/shared/input";
import { useToast } from "@/components/shared/toast";
import { acceptTeamInvitation } from "@/lib/team/actions";
import styles from "./team-enrollment-form.module.css";

export function TeamEnrollmentForm() {
  const [accepted, setAccepted] = useState(false);
  const [pending, setPending] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);
  const confirmationInput = useRef<HTMLInputElement>(null);
  const toast = useToast();

  return (
    <section className={styles.card} aria-labelledby="join-team-title">
      <div className={styles.badge}>
        <Icon name={accepted ? "check" : "team"} />
      </div>
      <header className={styles.header}>
        <h1 id="join-team-title" ref={heading} tabIndex={-1}>
          {accepted ? "Invitation accepted" : "Join your team"}
        </h1>
        <p>
          {accepted
            ? "Sign in with your invited email address and new password. Akiba will email you a verification code."
            : "Enter the invitation code from your email and create a password for your Akiba account."}
        </p>
      </header>
      {!accepted && (
        <Form
          className={styles.form}
          onSubmitAction={async (data) => {
            setPending(true);
            try {
              const result = await acceptTeamInvitation(data);
              if (result.kind !== "success") {
                toast.error(result.message);
                return;
              }
              setAccepted(true);
              requestAnimationFrame(() => heading.current?.focus());
            } catch {
              toast.warning(
                "We couldn’t confirm setup. If you already submitted the code, try signing in.",
              );
            } finally {
              if (passwordInput.current) passwordInput.current.value = "";
              if (confirmationInput.current)
                confirmationInput.current.value = "";
              setShowPasswords(false);
              setPending(false);
            }
          }}
        >
          <Input
            id="team-invitation-code"
            name="invitationCode"
            label="Invitation code"
            placeholder="Paste the code from your email"
            icon={<Icon name="key" />}
            maxLength={43}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            disabled={pending}
            required
          />
          <Input
            ref={passwordInput}
            id="team-password"
            name="password"
            label="Password"
            placeholder="Create a password"
            hint="Use at least eight characters."
            type={showPasswords ? "text" : "password"}
            icon={<Icon name="lock" />}
            autoComplete="new-password"
            minLength={8}
            maxLength={4096}
            disabled={pending}
            required
          />
          <Input
            ref={confirmationInput}
            id="team-confirm-password"
            name="confirmPassword"
            label="Confirm password"
            placeholder="Enter your password again"
            type={showPasswords ? "text" : "password"}
            icon={<Icon name="lock" />}
            autoComplete="new-password"
            minLength={8}
            maxLength={4096}
            disabled={pending}
            required
          />
          <button
            className={styles.visibility}
            type="button"
            aria-controls="team-password team-confirm-password"
            aria-pressed={showPasswords}
            disabled={pending}
            onClick={() => setShowPasswords((show) => !show)}
          >
            <Icon name={showPasswords ? "eye-off" : "eye"} />
            {showPasswords ? "Hide passwords" : "Show passwords"}
          </button>
          <Button
            type="submit"
            icon={<Icon name="arrow-right" />}
            loadingLabel="Accepting invitation"
          >
            Accept invitation
          </Button>
        </Form>
      )}
      <Link className={styles.link} href="/login" prefetch={false}>
        {accepted ? "Continue to sign-in" : "Back to sign-in"}
      </Link>
    </section>
  );
}
