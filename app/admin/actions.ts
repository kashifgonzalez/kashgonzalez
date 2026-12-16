"use server";
/**
 * Login, two-step codes, password reset and sign-out. These run only on the server, so no
 * Supabase code or key is ever sent to the browser.
 */
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAdminState, safeNext } from "@/lib/auth/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const text = (form: FormData, name: string, max = 200) => String(form.get(name) ?? "").trim().slice(0, max);

async function client() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/admin/login?error=unconfigured");
  return supabase;
}

export async function signIn(form: FormData) {
  const email = text(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "").slice(0, 200);
  if (!email || !password) redirect("/admin/login?error=missing");

  const supabase = await client();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  // The same message for every failure, so the form can't be used to find out who has an account.
  if (error) redirect(`/admin/login?error=${error.status && error.status >= 500 ? "unavailable" : "invalid"}`);

  const state = await getAdminState();
  if (state.status === "not_admin") {
    await state.supabase.auth.signOut();
    redirect("/admin/login?error=not_admin");
  }
  if (state.status === "needs_mfa") redirect("/admin/login/verify");
  if (state.status === "needs_mfa_setup") redirect("/admin/security");
  if (state.status === "ok") redirect("/admin");
  redirect(`/admin/login?error=${state.status === "unavailable" ? "unavailable" : "invalid"}`);
}

export async function verifyCode(form: FormData) {
  const code = text(form, "code", 10).replace(/\s+/g, "");
  const next = safeNext(text(form, "next"));
  const back = `/admin/login/verify?next=${encodeURIComponent(next)}`;
  if (!/^\d{6}$/.test(code)) redirect(`${back}&error=code`);

  const supabase = await client();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const factor = factors?.totp?.find((f) => f.status === "verified");
  if (!factor) redirect("/admin/security");
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (error) redirect(`${back}&error=code`);
  redirect(next);
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase?.auth.signOut();
  redirect("/admin/login?signed_out=1");
}

export async function requestReset(form: FormData) {
  const email = text(form, "email").toLowerCase();
  const supabase = await client();
  if (email) {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${proto}://${host}/admin/auth/confirm?next=/admin/reset`,
    });
  }
  // Always the same answer, whether or not the address has an account.
  redirect("/admin/forgot?sent=1");
}

export async function updatePassword(form: FormData) {
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  if (password.length < 12 || password.length > 200) redirect("/admin/reset?error=short");
  if (password !== confirm) redirect("/admin/reset?error=match");

  const state = await getAdminState();
  if (state.status === "needs_mfa") redirect("/admin/login/verify?next=/admin/reset");
  if (state.status !== "ok" && state.status !== "needs_mfa_setup") redirect("/admin/login?error=expired");
  const { error } = await state.supabase.auth.updateUser({ password });
  if (error) redirect(`/admin/reset?error=${error.code === "same_password" ? "same" : "weak"}`);
  redirect(state.status === "ok" ? "/admin?password=updated" : "/admin/security");
}

export type EnrolState =
  | { step: "start"; error?: string }
  | { step: "scan"; factorId: string; qr: string; secret: string; error?: string };

/** Two-step setup, step 1: make a new authenticator-app secret and its QR code. */
export async function startEnrol(): Promise<EnrolState> {
  const state = await getAdminState();
  if (state.status !== "needs_mfa_setup" && state.status !== "ok") return { step: "start", error: "session" };
  const { supabase } = state;
  // Clear half-finished setups from earlier attempts so they don't pile up.
  const { data: factors } = await supabase.auth.mfa.listFactors();
  for (const f of factors?.all ?? []) {
    if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: `Authenticator ${new Date().toISOString().slice(0, 10)}`,
  });
  if (error || !data) return { step: "start", error: "enrol" };
  return { step: "scan", factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

/** Two-step setup, step 2: confirm with the first 6-digit code from the app. */
export async function confirmEnrol(prev: EnrolState, form: FormData): Promise<EnrolState> {
  if (prev.step !== "scan") return prev;
  const code = text(form, "code", 10).replace(/\s+/g, "");
  if (!/^\d{6}$/.test(code)) return { ...prev, error: "code" };
  const supabase = await client();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: prev.factorId, code });
  if (error) return { ...prev, error: "code" };
  redirect("/admin?two_step=on");
}
