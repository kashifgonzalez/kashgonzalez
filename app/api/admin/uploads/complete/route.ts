/**
 * POST /api/admin/uploads/complete — step 2: the file is in R2; check it and record it.
 *   body:  { "key": "drafts/…", "width": 1080, "height": 1920, "durationS": 42.5, "alt": "…" }
 *   reply: { "id": "<media uuid>", "kind": "video" }
 * The real size and type are read back from storage (not trusted from the browser). A file
 * that breaks the rules is deleted again. New media starts as a private draft.
 */
import { adminPost, json } from "@/lib/cms/api";
import { checkUpload } from "@/lib/cms/media-rules";
import { DRAFT_KEY, r2 } from "@/lib/cms/r2";

const dim = (v: unknown) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 && n <= 20000 ? n : null;
};

export async function POST(request: Request) {
  const ctx = await adminPost(request);
  if ("response" in ctx) return ctx.response;

  const key = String(ctx.body.key ?? "");
  if (!DRAFT_KEY.test(key)) return json({ error: "bad_key" }, 400);

  const storage = r2();
  if (!storage) return json({ error: "storage_not_configured" }, 503);

  const stored = await storage.head(key);
  if (!stored) return json({ error: "not_uploaded" }, 404);

  const check = checkUpload(stored.contentType, stored.size);
  if (!check.ok || !key.endsWith(`.${check.ext}`)) {
    await storage.deleteDraft(key);
    return json({ error: check.ok ? "type" : check.error, message: check.ok ? "File type mismatch." : check.message }, 422);
  }

  const duration = Number(ctx.body.durationS);
  const { data, error } = await ctx.admin.supabase
    .from("media")
    .insert({
      kind: check.kind,
      storage_key: key,
      content_type: stored.contentType.toLowerCase(),
      size_bytes: stored.size,
      width: dim(ctx.body.width),
      height: dim(ctx.body.height),
      duration_s: check.kind === "video" && Number.isFinite(duration) && duration >= 0 && duration < 36000 ? duration : null,
      alt: String(ctx.body.alt ?? "").trim().slice(0, 500),
    })
    .select("id, kind")
    .single();
  if (error) return json({ error: error.code === "23505" ? "already_recorded" : "database" }, error.code === "23505" ? 409 : 500);
  return json(data, 201);
}
