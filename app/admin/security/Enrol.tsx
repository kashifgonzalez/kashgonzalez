"use client";
import { useActionState } from "react";
import { confirmEnrol, startEnrol, type EnrolState } from "../actions";
import { SubmitButton } from "../SubmitButton";
import { messages } from "../ui";
import styles from "../admin.module.css";

/** Two-step setup: show a QR code for an authenticator app, then confirm with its first code. */
export function Enrol() {
  const [state, action] = useActionState(
    async (prev: EnrolState, form: FormData) => (prev.step === "scan" ? confirmEnrol(prev, form) : startEnrol()),
    { step: "start" } as EnrolState,
  );

  return (
    <form action={action} className={styles.form}>
      {state.error && (
        <p className={styles.error} role="alert">
          {messages[state.error] ?? messages.enrol}
        </p>
      )}
      {state.step === "start" ? (
        <>
          <p className={styles.lead}>
            You&apos;ll need an authenticator app on your phone, such as Google Authenticator, Microsoft
            Authenticator or 1Password.
          </p>
          <SubmitButton pending="Preparing…">Set up two-step login</SubmitButton>
        </>
      ) : (
        <>
          <p className={styles.lead}>Scan this with your authenticator app, then enter the 6-digit code it shows.</p>
          {/* Supabase returns the QR code as an SVG data address; nothing is loaded from elsewhere. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.qr} src={state.qr} alt="QR code for your authenticator app" width={196} height={196} />
          <details>
            <summary className={styles.quiet}>Can&apos;t scan? Type this key instead</summary>
            <p className={styles.secret}>{state.secret}</p>
          </details>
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
          <SubmitButton pending="Checking…">Turn on two-step login</SubmitButton>
        </>
      )}
    </form>
  );
}
