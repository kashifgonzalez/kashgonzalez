/**
 * POST /api/admin/uploads — step 1 of an upload: asks for a one-file upload link.
 *   body:  { "contentType": "video/mp4", "size": 48213992 }
 *   reply: { "key": "drafts/2026/12/<uuid>.mp4", "uploadUrl": "https://…", "expiresIn": 600,
 *            "headers": { "Content-Type": "video/mp4" } }
 * The browser then PUTs the file straight to R2 (with progress), then calls /complete.
 * Admins with two-step login only; type and size are checked before any link is issued.
 */
import { adminPost, json } from "@/lib/cms/api";
import { checkUpload } from "@/lib/cms/media-rules";
import { newDraftKey, r2 } from "@/lib/cms/r2";

export async function POST(request: Request) {
  const ctx = await adminPost(request);
  if ("response" in ctx) return ctx.response;

  const contentType = String(ctx.body.contentType ?? "");
  const size = Number(ctx.body.size);
  const check = checkUpload(contentType, size);
  if (!check.ok) return json({ error: check.error, message: check.message }, 422);

  const storage = r2();
  if (!storage) return json({ error: "storage_not_configured" }, 503);

  const key = newDraftKey(check.ext);
  const type = contentType.toLowerCase().split(";")[0].trim();
  return json({
    key,
    uploadUrl: await storage.uploadUrl(key, type),
    expiresIn: storage.uploadLinkSeconds,
    headers: { "Content-Type": type },
  });
}
