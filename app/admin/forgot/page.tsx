import Link from "next/link";
import { requestReset } from "../actions";
import { SubmitButton } from "../SubmitButton";
import { Card, Note, one } from "../ui";
import styles from "../admin.module.css";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ForgotPage({ searchParams }: Props) {
  const q = await searchParams;
  return (
    <Card title="Reset password">
      {one(q.sent) ? (
        <Note>
          If that address belongs to an admin account, a reset link is on its way. It works once and expires
          after an hour. You&apos;ll still need your two-step code.
        </Note>
      ) : (
        <form action={requestReset} className={styles.form}>
          <label className={styles.field}>
            <span className={styles.label}>Email</span>
            <input className={styles.input} type="email" name="email" autoComplete="username" required autoFocus />
          </label>
          <SubmitButton pending="Sending…">Email me a link</SubmitButton>
        </form>
      )}
      <Link href="/admin/login" className={styles.quiet}>
        Back to log in
      </Link>
    </Card>
  );
}
