import { redirect } from "next/navigation";
import { getAdminState, safeNext } from "@/lib/auth/admin";
import { signOut, verifyCode } from "../../actions";
import { SubmitButton } from "../../SubmitButton";
import { Card, ErrorNote, one } from "../../ui";
import styles from "../../admin.module.css";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function VerifyPage({ searchParams }: Props) {
  const q = await searchParams;
  const next = safeNext(one(q.next));
  const state = await getAdminState();
  if (state.status === "ok") redirect(next);
  if (state.status === "needs_mfa_setup") redirect("/admin/security");
  if (state.status !== "needs_mfa") redirect(`/admin/login${state.status === "not_admin" ? "?error=not_admin" : ""}`);

  return (
    <Card title="Two-step login">
      <p className={styles.lead}>Enter the 6-digit code from your authenticator app.</p>
      <ErrorNote code={one(q.error)} />
      <form action={verifyCode} className={styles.form}>
        <input type="hidden" name="next" value={next} />
        <label className={styles.field}>
          <span className={styles.label}>Code</span>
          <input
            className={styles.code}
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,7}"
            maxLength={7}
            required
            autoFocus
          />
        </label>
        <SubmitButton pending="Checking…">Continue</SubmitButton>
      </form>
      <form action={signOut}>
        <button type="submit" className={styles.quiet}>
          Use a different account
        </button>
      </form>
    </Card>
  );
}
