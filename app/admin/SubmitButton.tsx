"use client";
import { useFormStatus } from "react-dom";
import styles from "./admin.module.css";

/** Submit button that shows it's working and can't be pressed twice. */
export function SubmitButton({ children, pending }: { children: string; pending: string }) {
  const { pending: busy } = useFormStatus();
  return (
    <button type="submit" className={styles.button} disabled={busy} aria-disabled={busy}>
      {busy ? pending : children}
    </button>
  );
}
