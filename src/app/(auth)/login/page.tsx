import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthNotice } from "@/components/auth/auth-notice";
import { LoginForm } from "@/components/auth/login-form";
import { safeDestination } from "@/lib/auth/contracts";
import { getSession } from "@/lib/auth/session.server";

export const metadata = {
  title: "Organization sign-in · Akiba",
  robots: { index: false, follow: false },
};

type Props = {
  searchParams: Promise<{ next?: string | string[] }>;
};

async function Login({ searchParams }: Props) {
  const destination = safeDestination((await searchParams).next);
  const result = await getSession();
  if (result.kind === "authenticated") redirect(destination);
  if (result.kind === "unavailable" || result.kind === "denied") {
    return (
      <AuthNotice
        title={result.kind === "denied" ? "Access unavailable" : undefined}
        message={result.problem.message}
        requestId={result.problem.requestId}
      />
    );
  }
  return <LoginForm destination={destination} />;
}

export default function LoginPage(props: Props) {
  return (
    <Suspense fallback={null}>
      <Login {...props} />
    </Suspense>
  );
}
