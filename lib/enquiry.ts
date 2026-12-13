/**
 * Enquiry validation, shared by the form (instant feedback) and the API route (the real check).
 */
import { projectTypes } from "@/content/contact";

export type Enquiry = {
  name: string;
  company: string;
  email: string;
  projectType: string;
  message: string;
};

export type EnquiryErrors = Partial<Record<keyof Enquiry, string>>;

export const LIMITS = { name: 100, company: 120, email: 200, message: 5000 } as const;

// Deliberately simple: something@something.tld, no spaces.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function cleanEnquiry(input: Record<string, unknown>): Enquiry {
  const s = (k: string) => (typeof input[k] === "string" ? (input[k] as string).trim() : "");
  return {
    name: s("name"),
    company: s("company"),
    email: s("email"),
    projectType: s("projectType"),
    message: s("message"),
  };
}

// Name, company and email are single-line fields (the name and company also go into the email's
// subject line), so line breaks there only ever come from scripts.
const LINE_BREAK = /[\r\n]/;

export function validateEnquiry(e: Enquiry): EnquiryErrors {
  const errors: EnquiryErrors = {};
  for (const k of ["name", "company", "email"] as const) {
    if (LINE_BREAK.test(e[k])) errors[k] = "Please keep this to one line";
  }
  if (Object.keys(errors).length) return errors;
  if (!e.name) errors.name = "Please enter your name";
  else if (e.name.length > LIMITS.name) errors.name = "Please shorten your name";

  if (e.company.length > LIMITS.company) errors.company = "Please shorten the company name";

  if (!e.email) errors.email = "Please enter your email";
  else if (e.email.length > LIMITS.email || !EMAIL.test(e.email)) errors.email = "Please check your email address";

  if (e.projectType && !(projectTypes as readonly string[]).includes(e.projectType)) {
    errors.projectType = "Please choose a project type from the list";
  }

  if (!e.message) errors.message = "Please tell me a little about your project";
  else if (e.message.length < 10) errors.message = "Please add a little more detail";
  else if (e.message.length > LIMITS.message) errors.message = "Please keep it under 5,000 characters";

  return errors;
}

/** What the API route answers with. */
export type EnquiryResponse =
  | { ok: true }
  | { ok: false; code: "invalid"; errors: EnquiryErrors }
  | { ok: false; code: "not_configured" | "rate_limited" | "send_failed" | "bad_request" };
