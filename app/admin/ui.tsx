import type { ReactNode } from "react";
import styles from "./admin.module.css";

/** Plain-English messages for the ?error= codes used by the admin pages and actions. */
export const messages: Record<string, string> = {
  missing: "Enter your email and password.",
  invalid: "That email and password don't match an admin account.",
  not_admin: "This account isn't authorised to use the admin.",
  unconfigured: "The admin isn't set up yet. See CMS-PLAN.md, Account setup.",
  unavailable: "The login service didn't respond. If it keeps happening, check the Supabase project isn't paused.",
  expired: "That link or session has expired. Please start again.",
  code: "That code didn't work. Codes change every 30 seconds, so try the current one.",
  session: "Your session has expired. Please log in again.",
  enrol: "Two-step setup couldn't start. Please try again.",
  short: "Use at least 12 characters.",
  match: "The two passwords don't match.",
  same: "That's the current password. Choose a new one.",
  weak: "That password wasn't accepted. Try a longer one that isn't used anywhere else.",
};

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main id="content" tabIndex={-1} className={styles.center}>
      <div className={styles.card}>
        <div className={styles.brand}>
          <span>Kash · Admin</span>
        </div>
        <h1 className={styles.title}>{title}</h1>
        {children}
      </div>
    </main>
  );
}

export function ErrorNote({ code }: { code?: string }) {
  if (!code) return null;
  return (
    <p className={styles.error} role="alert">
      {messages[code] ?? "Something went wrong. Please try again."}
    </p>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return (
    <p className={styles.notice} role="status">
      {children}
    </p>
  );
}

export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
