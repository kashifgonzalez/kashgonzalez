/**
 * GET /api/admin/media/preview?key=drafts/… — shows a private draft to a logged-in admin by
 * redirecting to a signed link that works for 5 minutes. Visitors get 401/403.
 */
import { requireAdminApi } from "@/lib/auth/admin";
import { json } from "@/lib/cms/api";
import { DRAFT_KEY, r2 } from "@/lib/cms/r2";

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const key = new URL(request.url).searchParams.get("key") ?? "";
  if (!DRAFT_KEY.test(key)) return json({ error: "bad_key" }, 400);

  const storage = r2();
  if (!storage) return json({ error: "storage_not_configured" }, 503);

  return new Response(null, {
    status: 302,
    headers: { Location: await storage.previewUrl(key), "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}
