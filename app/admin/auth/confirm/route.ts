/**
 * Landing point for links in Supabase emails (password reset). Turns the one-time link into a
 * login session, then continues to an /admin page. Handles both link styles Supabase sends:
 *   ?token_hash=…&type=recovery   (recommended email template, see CMS-PLAN.md)
 *   ?code=…                        (default template)
 */
import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const ALLOWED: EmailOtpType[] = ["recovery", "email", "email_change"];

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const next = safeNext(q.get("next"));
  const fail = NextResponse.redirect(new URL("/admin/login?error=expired", request.url));

  const supabase = await createSupabaseServerClient();
  if (!supabase) return fail;

  const tokenHash = q.get("token_hash");
  const type = q.get("type") as EmailOtpType | null;
  const code = q.get("code");

  let ok = false;
  if (tokenHash && type && ALLOWED.includes(type)) {
    ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  } else if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  }
  if (!ok) return fail;
  return NextResponse.redirect(new URL(next, request.url));
}
