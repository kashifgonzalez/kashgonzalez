/** Small shared pieces for the /api/admin routes. */
import "server-only";
import { requireAdminApi, sameOrigin } from "@/lib/auth/admin";

const NO_STORE = { "Cache-Control": "private, no-store" };

export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: NO_STORE });

/** Reads a small JSON body (these routes never receive files, only details about them). */
async function readJson(request: Request, maxBytes = 8 * 1024): Promise<Record<string, unknown> | null> {
  const text = await request.text();
  if (text.length > maxBytes) return null;
  try {
    const v = JSON.parse(text);
    return v && typeof v === "object" && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

/**
 * The checks every admin POST runs first: same-site request, logged-in admin with two-step
 * login, and a valid JSON body. Returns either the admin and body, or the error response.
 */
export async function adminPost(request: Request) {
  if (!sameOrigin(request)) return { response: json({ error: "cross_site" }, 403) } as const;
  const auth = await requireAdminApi();
  if (!auth.ok) return { response: auth.response } as const;
  const body = await readJson(request);
  if (!body) return { response: json({ error: "bad_request" }, 400) } as const;
  return { admin: auth.admin, body } as const;
}
