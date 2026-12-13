/**
 * POST /api/contact — receives the enquiry form and emails it to Kash.
 *
 * Delivery uses Resend (https://resend.com) through its HTTP API, so no extra package is
 * needed. Set these in Vercel → Project → Settings → Environment Variables (server only,
 * never prefixed with NEXT_PUBLIC_):
 *
 *   RESEND_API_KEY      required  API key from resend.com
 *   CONTACT_TO_EMAIL    optional  where enquiries go (defaults to the site email)
 *   CONTACT_FROM_EMAIL  optional  sender, e.g. "Portfolio <enquiries@yourdomain.com>"
 *                                 (needs a domain verified in Resend; until then the default
 *                                 test sender only delivers to the Resend account's own email)
 *
 * Without RESEND_API_KEY the route answers 503 "not_configured" and the form says so:
 * nothing pretends to have been sent.
 */
import { site } from "@/content/site";
import { cleanEnquiry, validateEnquiry, type EnquiryResponse } from "@/lib/enquiry";

const reply = (body: EnquiryResponse, status: number) => Response.json(body, { status });

// Light abuse guard: at most 5 enquiries per address per 10 minutes, per server instance.
const WINDOW_MS = 10 * 60 * 1000;
const hits = new Map<string, number[]>();
function limited(key: string) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(key, recent);
  return recent.length > 5;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// The largest valid enquiry is well under this (5,000-character message plus short fields).
const MAX_BODY_BYTES = 32 * 1024;

/** Browsers always send Origin on form posts; a different site's origin means a cross-site post. */
function fromThisSite(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true; // non-browser clients; validation and rate limits still apply
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!fromThisSite(request)) return reply({ ok: false, code: "bad_request" }, 403);
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) return reply({ ok: false, code: "bad_request" }, 413);

  let raw: Record<string, unknown>;
  try {
    const body = await request.text();
    if (body.length > MAX_BODY_BYTES) return reply({ ok: false, code: "bad_request" }, 413);
    raw = JSON.parse(body);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("not an object");
  } catch {
    return reply({ ok: false, code: "bad_request" }, 400);
  }

  // Honeypot: a hidden field people never see. Bots that fill it get a quiet "ok".
  if (typeof raw.website === "string" && raw.website.trim() !== "") return reply({ ok: true }, 200);

  const enquiry = cleanEnquiry(raw);
  const errors = validateEnquiry(enquiry);
  if (Object.keys(errors).length) return reply({ ok: false, code: "invalid", errors }, 422);

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (limited(ip)) return reply({ ok: false, code: "rate_limited" }, 429);

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return reply({ ok: false, code: "not_configured" }, 503);

  const to = process.env.CONTACT_TO_EMAIL || site.email;
  const from = process.env.CONTACT_FROM_EMAIL || "Portfolio enquiry <onboarding@resend.dev>";
  const { name, company, email, projectType, message } = enquiry;

  const rows: [string, string][] = [
    ["Name", name],
    ["Company", company || "—"],
    ["Email", email],
    ["Project type", projectType || "—"],
  ];
  const text = `${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${message}\n`;
  const html =
    `<table cellpadding="4" style="font-family:monospace;font-size:13px">` +
    rows.map(([k, v]) => `<tr><td style="color:#777">${k}</td><td>${escapeHtml(v)}</td></tr>`).join("") +
    `</table><p style="font-family:monospace;font-size:13px;white-space:pre-wrap">${escapeHtml(message)}</p>`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: email,
        subject: `New enquiry from ${name}${company ? ` (${company})` : ""}`,
        text,
        html,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.error("Contact form: Resend responded", res.status, await res.text().catch(() => ""));
      return reply({ ok: false, code: "send_failed" }, 502);
    }
  } catch (err) {
    console.error("Contact form: could not reach Resend", err);
    return reply({ ok: false, code: "send_failed" }, 502);
  }

  return reply({ ok: true }, 200);
}
