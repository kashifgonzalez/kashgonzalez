import Link from "next/link";
import { requireAdmin } from "@/lib/auth/admin";
import { cmsContentEnabled, r2Config } from "@/lib/cms/env";
import { signOut } from "./actions";
import { Note, one } from "./ui";
import styles from "./admin.module.css";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const SECTIONS = ["Homepage", "Projects", "Services", "About", "Media"];

/** Phase 8B: the protected shell only. The editors arrive in Phase 8C/8D. */
export default async function AdminHome({ searchParams }: Props) {
  const admin = await requireAdmin();
  const q = await searchParams;

  const checks = [
    { label: "Login and database (Supabase)", on: true },
    { label: "Two-step login", on: true },
    { label: "Media storage (Cloudflare R2)", on: !!r2Config() },
    { label: "Public pages read published CMS content", on: cmsContentEnabled() },
  ];

  return (
    <main id="content" tabIndex={-1} className={styles.shell}>
      <header className={styles.top}>
        <span>Kash · Admin</span>
        <div className={styles.row}>
          <span className={styles.muted}>{admin.email}</span>
          <form action={signOut}>
            <button type="submit" className={styles.signOut}>
              Log out
            </button>
          </form>
        </div>
      </header>

      <nav className={styles.nav} aria-label="Admin sections">
        {SECTIONS.map((s) => (
          <span key={s} aria-disabled="true" title="Coming in the next phase">
            {s}
          </span>
        ))}
      </nav>

      {one(q.two_step) && <Note>Two-step login is on.</Note>}
      {one(q.password) && <Note>Your password has been changed.</Note>}

      <section className={styles.panel} aria-labelledby="status">
        <h2 id="status">Status</h2>
        <ul className={styles.list}>
          {checks.map((c) => (
            <li key={c.label}>
              <span>{c.label}</span>
              <span className={c.on ? styles.ok : styles.off}>{c.on ? "Ready" : "Not set up"}</span>
            </li>
          ))}
        </ul>
        <p className={styles.muted}>Editing projects and media arrives in the next phase.</p>
      </section>

      <section className={styles.panel} aria-labelledby="account">
        <h2 id="account">Account</h2>
        <div className={styles.nav}>
          <Link href="/admin/reset" className={styles.signOut}>
            Change password
          </Link>
          <Link href="/admin/security" className={styles.signOut}>
            Two-step login
          </Link>
          <Link href="/" className={styles.signOut}>
            View website
          </Link>
        </div>
      </section>
    </main>
  );
}
