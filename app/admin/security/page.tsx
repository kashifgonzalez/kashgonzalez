import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminState } from "@/lib/auth/admin";
import { signOut } from "../actions";
import { Card, Note } from "../ui";
import { Enrol } from "./Enrol";
import styles from "../admin.module.css";

/**
 * Two-step login setup. A listed admin without an authenticator yet can reach only this page;
 * everything else in the admin (and every write in the database) requires two-step login.
 */
export default async function SecurityPage() {
  const state = await getAdminState();
  if (state.status === "needs_mfa") redirect("/admin/login/verify?next=/admin/security");
  if (state.status !== "ok" && state.status !== "needs_mfa_setup") redirect("/admin/login");

  if (state.status === "ok") {
    return (
      <Card title="Two-step login">
        <Note>Two-step login is on for {state.email}.</Note>
        <p className={styles.lead}>
          Lost your phone? Ask whoever manages the Supabase project to remove the old authenticator
          (CMS-PLAN.md, Account recovery). You&apos;ll be asked to set up a new one at your next login.
        </p>
        <Link href="/admin" className={styles.quiet}>
          Back to dashboard
        </Link>
      </Card>
    );
  }

  return (
    <Card title="Turn on two-step login">
      <p className={styles.lead}>
        For security, the admin asks for a code from your phone as well as your password. This takes about a
        minute.
      </p>
      <Enrol />
      <form action={signOut}>
        <button type="submit" className={styles.quiet}>
          Log out
        </button>
      </form>
    </Card>
  );
}
