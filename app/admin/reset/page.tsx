import { redirect } from "next/navigation";
import { getAdminState } from "@/lib/auth/admin";
import { updatePassword } from "../actions";
import { SubmitButton } from "../SubmitButton";
import { Card, ErrorNote, one } from "../ui";
import styles from "../admin.module.css";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Reached from the reset email (via /admin/auth/confirm), or from the dashboard. */
export default async function ResetPage({ searchParams }: Props) {
  const q = await searchParams;
  const state = await getAdminState();
  if (state.status === "needs_mfa") redirect("/admin/login/verify?next=/admin/reset");
  if (state.status !== "ok" && state.status !== "needs_mfa_setup") redirect("/admin/login?error=expired");

  return (
    <Card title="New password">
      <ErrorNote code={one(q.error)} />
      <form action={updatePassword} className={styles.form}>
        <input type="email" name="email" autoComplete="username" value={state.email} readOnly hidden />
        <label className={styles.field}>
          <span className={styles.label}>New password (12+ characters)</span>
          <input className={styles.input} type="password" name="password" autoComplete="new-password" minLength={12} required autoFocus />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Type it again</span>
          <input className={styles.input} type="password" name="confirm" autoComplete="new-password" minLength={12} required />
        </label>
        <SubmitButton pending="Saving…">Save password</SubmitButton>
      </form>
    </Card>
  );
}
