import { TeamEnrollmentForm } from "@/components/team/team-enrollment-form";

export const metadata = {
  title: "Join your team · Akiba",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function JoinTeamPage() {
  return <TeamEnrollmentForm />;
}
