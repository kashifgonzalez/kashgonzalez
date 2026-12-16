/**
 * Runs only for /admin and /api/admin (see `matcher`): the public site never passes through
 * here, so it's exactly as fast as before.
 *
 * It keeps the admin's login cookies fresh and sends signed-out visitors to the login page.
 * This is a convenience, not the security boundary: every admin page, action and API route
 * checks the login and the admin list again on the server (lib/auth/admin.ts), and the
 * database's own rules (row-level security) check it a third time.
 */
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_ADMIN_PATHS = ["/admin/login", "/admin/forgot", "/admin/auth/confirm"];

export async function proxy(request: NextRequest) {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  // Not set up yet: the pages themselves explain this.
  if (!url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, headers) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // getClaims() verifies the token's signature (and refreshes it when it's about to expire).
  const { data } = await supabase.auth.getClaims();
  const signedIn = !!data?.claims?.sub;

  const path = request.nextUrl.pathname;
  const isPage = !path.startsWith("/api/");
  const isPublic = PUBLIC_ADMIN_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
  if (isPage && !signedIn && !isPublic) {
    const to = request.nextUrl.clone();
    to.pathname = "/admin/login";
    to.search = "";
    const redirect = NextResponse.redirect(to);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/api/admin/:path*"],
};
