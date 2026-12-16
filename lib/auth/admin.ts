/**
 * The server-side admin check used by every /admin page, Server Action and /api/admin route.
 *
 * An admin is someone who:
 *   1. has a valid Supabase login (verified with Supabase's server, not just read from a cookie),
 *   2. is listed in the database's `admins` table (public sign-up is switched off as well), and
 *   3. has completed two-step login in this session (assurance level "aal2").
 *
 * The database enforces 2 and 3 again in its row-level security rules (supabase/migrations),
 * so even a bug here could not expose or change draft content.
 */
import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type Client = NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>;

export type AdminState =
  | { status: "unconfigured" }
  | { status: "unavailable" }
  | { status: "signed_out" }
  | { status: "not_admin"; supabase: Client }
  /** Listed admin without a two-step factor yet: may only reach /admin/security to add one. */
  | { status: "needs_mfa_setup"; supabase: Client; email: string }
  /** Has a factor but hasn't entered a code in this session yet. */
  | { status: "needs_mfa"; supabase: Client; email: string }
  | { status: "ok"; supabase: Client; email: string; userId: string };

export async function getAdminState(): Promise<AdminState> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { status: "unconfigured" };

  // getUser() asks Supabase's auth server, so a revoked or forged session is rejected.
  const { data: userData, error: userError } = await supabase.auth.getUser();
  const user = userData?.user;
  if (!user) {
    // No reply from Supabase (network trouble, or a paused project answering HTTP 540) is
    // "unavailable"; a missing or rejected session is simply "signed out". Either way: no access.
    const code = userError?.status ?? 0;
    const unreachable = !!userError && userError.name !== "AuthSessionMissingError" && (code === 0 || code >= 500);
    return { status: unreachable ? "unavailable" : "signed_out" };
  }

  const { data: listed, error: listError } = await supabase.rpc("is_admin_account");
  if (listError) return { status: "unavailable" };
  if (listed !== true) return { status: "not_admin", supabase };

  const email = user.email ?? "";
  const { data: aal, error: aalError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aalError || !aal) return { status: "unavailable" };
  if (aal.nextLevel !== "aal2") return { status: "needs_mfa_setup", supabase, email };
  if (aal.currentLevel !== "aal2") return { status: "needs_mfa", supabase, email };
  return { status: "ok", supabase, email, userId: user.id };
}

/** For admin pages and Server Actions: returns the signed-in admin or redirects. */
export async function requireAdmin() {
  const state = await getAdminState();
  switch (state.status) {
    case "ok":
      return state;
    case "needs_mfa_setup":
      redirect("/admin/security");
    case "needs_mfa":
      redirect("/admin/login/verify");
    case "unconfigured":
    case "unavailable":
      redirect(`/admin/login?error=${state.status}`);
    case "not_admin":
      await state.supabase.auth.signOut();
      redirect("/admin/login?error=not_admin");
    default:
      redirect("/admin/login");
  }
}

/** For /api/admin routes: the signed-in admin, or a JSON error response to return as is. */
export async function requireAdminApi(): Promise<
  { ok: true; admin: Extract<AdminState, { status: "ok" }> } | { ok: false; response: Response }
> {
  const state = await getAdminState();
  if (state.status === "ok") return { ok: true, admin: state };
  const [status, error] =
    state.status === "unconfigured"
      ? [503, "not_configured"]
      : state.status === "unavailable"
        ? [503, "unavailable"]
        : state.status === "signed_out"
          ? [401, "signed_out"]
          : state.status === "not_admin"
            ? [403, "forbidden"]
            : [403, "two_step_required"];
  return {
    ok: false,
    response: Response.json({ error }, { status, headers: { "Cache-Control": "private, no-store" } }),
  };
}

/**
 * Cookie-authenticated POSTs must come from this site's own pages (a basic cross-site request
 * forgery guard on top of the SameSite=Lax login cookies). Browsers always send Origin on these.
 */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    return !!host && new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Only ever continue to an /admin page, never to an outside address passed in a link. */
export function safeNext(value: string | null | undefined): string {
  return value && /^\/admin(\/[a-z0-9_-]+)*$/i.test(value) ? value : "/admin";
}
