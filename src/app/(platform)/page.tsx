import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthNotice } from "@/components/auth/auth-notice";
import { AuthScreen } from "@/components/auth/auth-screen";
import { readOrganizationEntitlements } from "@/lib/auth/entitlements.server";
import { getSession } from "@/lib/auth/session.server";
import { Icon } from "@/components/shared/icon";
import { LoadingState } from "@/components/shared/loading-state";
import styles from "./page.module.css";

// The workspace may redirect after checking the request's organization session.
export const instant = false;

async function PlanFeatures() {
  const features = await readOrganizationEntitlements();
  const hasRoles = features?.includes("organization.roles_management");
  return (
    <div className={styles.note}>
      <Icon name="key" />
      <div>
        <h2>Roles &amp; Permissions</h2>
        <p>
          {features === null
            ? "We couldn’t check your plan features. Refresh to try again."
            : hasRoles
              ? "Included in your plan."
              : "Your current subscription doesn’t include this feature."}
        </p>
        {hasRoles && <Link href="/roles">Manage roles and permissions</Link>}
      </div>
    </div>
  );
}

async function AccountLanding() {
  const result = await getSession();
  if (result.kind === "unauthenticated") redirect("/login?expired=1&next=%2F");
  if (result.kind === "denied" || result.kind === "unavailable") {
    return (
      <AuthScreen>
        <AuthNotice
          title={result.kind === "denied" ? "Access unavailable" : undefined}
          message={result.problem.message}
          requestId={result.problem.requestId}
        />
      </AuthScreen>
    );
  }
  return (
    <section className={styles.welcome}>
      <div className={styles.status}>
        <Icon name="check" /> Verified organization session
      </div>
      <h1>Welcome back, {result.session.displayName}.</h1>
      <p>You&apos;re signed in to the Akiba Organization Portal.</p>
      <p className={styles.account}>{result.session.email}</p>
      <Suspense fallback={<p>Checking plan access…</p>}>
        <PlanFeatures />
      </Suspense>
    </section>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<LoadingState phase="workspace" />}>
      <AccountLanding />
    </Suspense>
  );
}
