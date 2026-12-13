"use client";

import { useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { contact, projectTypes } from "@/content/contact";
import { site } from "@/content/site";
import { LetterSwap } from "@/components/LetterSwap";
import { cleanEnquiry, validateEnquiry, type Enquiry, type EnquiryErrors, type EnquiryResponse } from "@/lib/enquiry";
import styles from "./Contact.module.css";

type Status = "idle" | "sending" | "sent" | "error" | "not_configured";

const empty: Enquiry = { name: "", company: "", email: "", projectType: "", message: "" };
const order: (keyof Enquiry)[] = ["name", "company", "email", "projectType", "message"];
const required: (keyof Enquiry)[] = ["name", "email", "message"];
const delay = (s: number) => ({ "--d": `${s}s` }) as CSSProperties;

export function ContactForm() {
  const f = contact.form;
  const [values, setValues] = useState<Enquiry>(empty);
  const [errors, setErrors] = useState<EnquiryErrors>({});
  const [status, setStatus] = useState<Status>("idle");
  const formRef = useRef<HTMLFormElement>(null);
  // Set synchronously, so even clicks that land before React re-renders can't send twice.
  const inFlight = useRef(false);

  const complete = required.every((k) => values[k].trim() !== "");
  const sending = status === "sending";

  const set = (k: keyof Enquiry, v: string) => {
    setValues((prev) => ({ ...prev, [k]: v }));
    if (errors[k]) setErrors((prev) => ({ ...prev, [k]: undefined }));
    if (status === "sent" || status === "error" || status === "not_configured") setStatus("idle");
  };

  const focusFirst = (errs: EnquiryErrors) => {
    const first = order.find((k) => errs[k]);
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  };

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending || inFlight.current) return;
    const data = new FormData(e.currentTarget);
    const enquiry = cleanEnquiry(values);
    const errs = validateEnquiry(enquiry);
    setErrors(errs);
    if (Object.keys(errs).length) {
      focusFirst(errs);
      return;
    }

    setStatus("sending");
    inFlight.current = true;
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...enquiry, website: data.get("website") ?? "" }),
      });
      const body = (await res.json().catch(() => null)) as EnquiryResponse | null;
      if (res.ok && body?.ok) {
        setValues(empty);
        setStatus("sent");
        return;
      }
      if (body && !body.ok && body.code === "invalid") {
        setErrors(body.errors);
        setStatus("idle");
        focusFirst(body.errors);
        return;
      }
      setStatus(body && !body.ok && body.code === "not_configured" ? "not_configured" : "error");
    } catch {
      setStatus("error");
    } finally {
      inFlight.current = false;
    }
  }

  const field = (k: keyof Enquiry) => ({
    id: `enquiry-${k}`,
    name: k,
    value: values[k],
    "aria-invalid": errors[k] ? true : undefined,
    "aria-describedby": errors[k] ? `enquiry-${k}-error` : undefined,
    disabled: sending,
  });

  const row = (n: number, k: keyof Enquiry, control: ReactNode, tall = false) => (
    <div className={`${styles.row} ${tall ? styles.rowTall : ""} ${styles.enter}`} style={delay(0.35 + n * 0.06)}>
      <span className={`${styles.num} ${styles.muted}`} aria-hidden="true">
        {String(n).padStart(2, "0")}
      </span>
      <label className={styles.label} htmlFor={`enquiry-${k}`}>
        {f[k].label}
        {required.includes(k) ? <span className="sr-only"> (required)</span> : null}
      </label>
      <div className={styles.control}>
        {control}
        {errors[k] ? (
          <p id={`enquiry-${k}-error`} className={styles.error}>
            {errors[k]}
          </p>
        ) : null}
      </div>
    </div>
  );

  const hint =
    status === "sending" ? f.sending : complete ? f.hintReady : f.hintIncomplete;

  return (
    <form ref={formRef} className={styles.form} onSubmit={onSubmit} noValidate aria-busy={sending}>
      {row(
        1,
        "name",
        <input
          {...field("name")}
          type="text"
          autoComplete="name"
          placeholder={f.name.placeholder}
          required
          maxLength={100}
          onChange={(e) => set("name", e.target.value)}
          className={styles.input}
        />,
      )}
      {row(
        2,
        "company",
        <input
          {...field("company")}
          type="text"
          autoComplete="organization"
          placeholder={f.company.placeholder}
          maxLength={120}
          onChange={(e) => set("company", e.target.value)}
          className={styles.input}
        />,
      )}
      {row(
        3,
        "email",
        <input
          {...field("email")}
          type="email"
          inputMode="email"
          autoComplete="email"
          spellCheck={false}
          placeholder={f.email.placeholder}
          required
          maxLength={200}
          onChange={(e) => set("email", e.target.value)}
          className={styles.input}
        />,
      )}
      {row(
        4,
        "projectType",
        <div className={styles.selectWrap}>
          <select
            {...field("projectType")}
            onChange={(e) => set("projectType", e.target.value)}
            className={`${styles.input} ${styles.select}`}
            data-empty={values.projectType === "" ? "" : undefined}
          >
            <option value="">{f.projectType.placeholder}</option>
            {projectTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <span className={styles.chevron} aria-hidden="true" />
        </div>,
      )}
      {row(
        5,
        "message",
        <textarea
          {...field("message")}
          placeholder={f.message.placeholder}
          required
          maxLength={5000}
          onChange={(e) => set("message", e.target.value)}
          className={`${styles.input} ${styles.textarea}`}
        />,
        true,
      )}

      {/* Honeypot: hidden from people and screen readers; bots tend to fill it in. */}
      <div className={styles.trap} aria-hidden="true">
        <label htmlFor="enquiry-website">Website</label>
        <input id="enquiry-website" name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      <div className={styles.notice} role="status" aria-live="polite">
        {status === "sent" ? <p>{f.success}</p> : null}
        {status === "error" || status === "not_configured" ? (
          <p className={styles.noticeError}>
            {status === "error" ? f.error : f.notConfigured}{" "}
            <a href={`mailto:${site.email}`} className={styles.noticeLink}>
              {site.email}
            </a>
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        className={`${styles.submit} ${styles.enter}`}
        style={delay(0.7)}
        data-ready={complete && !sending ? "" : undefined}
        aria-disabled={sending || undefined}
      >
        <LetterSwap text={contact.form.submit} />
        <span className={styles.hint} aria-hidden="true">
          {hint}
          <span className={styles.square} data-pulse={sending ? "" : undefined} />
        </span>
      </button>
    </form>
  );
}
