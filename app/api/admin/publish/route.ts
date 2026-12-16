/**
 * POST /api/admin/publish — publish or unpublish one project. Admins with two-step login only.
 *   body: { "slug": "lisbon-golden-hour", "action": "publish" | "unpublish" }
 * Publishing refreshes just that project's page and the project lists (homepage, Work,
 * sitemap), within seconds and without a redeploy. The dashboard's Publish button (8C) calls this.
 */
import { adminPost, json } from "@/lib/cms/api";
import { PublishError, publishProject, unpublishProject } from "@/lib/cms/publish";
import { r2 } from "@/lib/cms/r2";

export async function POST(request: Request) {
  const ctx = await adminPost(request);
  if ("response" in ctx) return ctx.response;

  const slug = String(ctx.body.slug ?? "");
  const action = ctx.body.action === "unpublish" ? "unpublish" : "publish";
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return json({ error: "bad_slug" }, 400);

  try {
    if (action === "unpublish") {
      await unpublishProject(ctx.admin.supabase, slug);
      return json({ ok: true, slug, status: "hidden" });
    }
    const storage = r2();
    if (!storage) return json({ error: "storage_not_configured" }, 503);
    await publishProject(ctx.admin.supabase, storage, slug);
    return json({ ok: true, slug, status: "published" });
  } catch (e) {
    if (e instanceof PublishError) return json({ error: e.code }, e.status);
    console.error("Publish failed:", e);
    return json({ error: "publish_failed" }, 500);
  }
}
