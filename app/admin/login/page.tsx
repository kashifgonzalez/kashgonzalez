import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminState } from "@/lib/auth/admin";
import { signIn } from "../actions";
import { SubmitButton } from "../SubmitButton";
import { Card, ErrorNote, Note, one } from "../ui";
import styles from "../admin.module.css";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function LoginPage({ searchParams }: Props) {
  const q = await searchParams;
  const state = await getAdminState();
  if (state.status === "ok") redirect("/admin");
  if (state.status === "needs_mfa") redirect("/admin/login/verify");
  if (state.status === "needs_mfa_setup") redirect("/admin/security");

  if (state.status === "unconfigured") {
    return (
      <Card title="Admin not set up yet">
        <p className={styles.lead}>
          The content manager needs its Supabase account connected before anyone can log in. The public
          website works normally in the meantime.
        </p>
      </Card>
    );
  }

  return (
    <Card title="Log in">
      {one(q.signed_out) && <Note>You&apos;ve been logged out.</Note>}
      <ErrorNote code={one(q.error) ?? (state.status === "unavailable" ? "unavailable" : undefined)} />
      <form action={signIn} className={styles.form}>
        <label className={styles.field}>
          <span className={styles.label}>Email</span>
          <input className={styles.input} type="email" name="email" autoComplete="username" required autoFocus />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Password</span>
          <input className={styles.input} type="password" name="password" autoComplete="current-password" required />
        </label>
        <SubmitButton pending="Logging in…">Log in</SubmitButton>
      </form>
      <Link href="/admin/forgot" className={styles.quiet}>
        Forgot password
      </Link>
    </Card>
  );
}
