/**
 * What the admin accepts for upload. Shared by the browser (to explain problems before a long
 * upload starts) and the server (which enforces it). No secrets here.
 *
 * Photos: the dashboard (Phase 8C) resizes them in the browser into web sizes before upload,
 * so originals of any size are fine on Kashif's side; what reaches storage is a web image.
 * Videos: H.264 MP4 as exported with the settings in CMS-PLAN.md § Export settings.
 */
export const MEDIA_RULES = {
  image: {
    types: { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png", "image/avif": "avif" } as Record<string, string>,
    maxBytes: 25 * 1024 * 1024,
  },
  video: {
    types: { "video/mp4": "mp4" } as Record<string, string>,
    maxBytes: 500 * 1024 * 1024,
  },
} as const;

export type UploadKind = keyof typeof MEDIA_RULES;

export type UploadCheck =
  | { ok: true; kind: UploadKind; ext: string }
  | { ok: false; error: "type" | "size" | "empty"; message: string };

const mb = (n: number) => `${Math.round(n / 1024 / 1024)} MB`;

export function checkUpload(contentType: string, sizeBytes: number): UploadCheck {
  const type = contentType.toLowerCase().split(";")[0].trim();
  const kind: UploadKind | null = type in MEDIA_RULES.image.types ? "image" : type in MEDIA_RULES.video.types ? "video" : null;
  if (!kind) {
    const hint =
      type === "image/heic" || type === "image/heif"
        ? "iPhone HEIC photos need converting to JPEG first (Photos app: Export, or AirDrop to a Mac)."
        : type === "video/quicktime"
          ? "Export the video as MP4 (H.264) first; see the export settings."
          : "Use a JPEG, PNG, WebP or AVIF photo, or an MP4 video.";
    return { ok: false, error: "type", message: `That file type isn't supported. ${hint}` };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) return { ok: false, error: "empty", message: "That file is empty." };
  const max = MEDIA_RULES[kind].maxBytes;
  if (sizeBytes > max) {
    return {
      ok: false,
      error: "size",
      message: `That file is ${mb(sizeBytes)}; the limit for ${kind === "video" ? "videos" : "photos"} is ${mb(max)}.`,
    };
  }
  return { ok: true, kind, ext: MEDIA_RULES[kind].types[type] };
}
