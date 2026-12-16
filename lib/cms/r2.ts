/**
 * Cloudflare R2 (S3-compatible) access, server only. The keys never leave the server: browsers
 * only ever receive short-lived signed links for one file.
 *
 *   Private bucket  every upload lands here, at drafts/<yyyy>/<mm>/<uuid>.<ext>. Not public.
 *                   Admins preview drafts through 5-minute signed links.
 *   Public bucket   on Publish a file is copied here as m/<uuid>.<ext> and served from
 *                   R2_PUBLIC_BASE_URL. The name never changes, so it can be cached for a year.
 *
 * Big videos go straight from the browser to R2 with the signed link; they never pass
 * through Vercel's server functions.
 */
import "server-only";
import { AwsClient } from "aws4fetch";
import { r2Config, type R2Config } from "./env";

const UPLOAD_LINK_SECONDS = 10 * 60;
const PREVIEW_LINK_SECONDS = 5 * 60;

function client(c: R2Config) {
  return new AwsClient({ accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey, service: "s3", region: "auto" });
}

const objectUrl = (c: R2Config, bucket: string, key: string) =>
  `https://${c.accountId}.r2.cloudflarestorage.com/${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;

/** A new, never-reused key for an upload. */
export function newDraftKey(ext: string, now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `drafts/${y}/${m}/${crypto.randomUUID()}.${ext}`;
}

export const DRAFT_KEY = /^drafts\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.[a-z0-9]{2,5}$/;

/** The public file name for a draft key: drafts/2026/12/<uuid>.webp → m/<uuid>.webp */
export const publicKeyFor = (draftKey: string) => `m/${draftKey.split("/").pop()}`;

async function presign(c: R2Config, method: "PUT" | "GET", key: string, seconds: number, contentType?: string) {
  const url = new URL(objectUrl(c, c.privateBucket, key));
  url.searchParams.set("X-Amz-Expires", String(seconds));
  const signed = await client(c).sign(
    new Request(url, { method, headers: contentType ? { "Content-Type": contentType } : undefined }),
    // The Content-Type is part of the signature, so the link only accepts that type of file.
    { aws: { signQuery: true, allHeaders: !!contentType } },
  );
  return signed.url;
}

export type R2 = NonNullable<ReturnType<typeof r2>>;

/** null when R2 isn't set up yet. */
export function r2() {
  const c = r2Config();
  if (!c) return null;
  const aws = client(c);
  return {
    uploadUrl: (key: string, contentType: string) => presign(c, "PUT", key, UPLOAD_LINK_SECONDS, contentType),
    previewUrl: (key: string) => presign(c, "GET", key, PREVIEW_LINK_SECONDS),
    uploadLinkSeconds: UPLOAD_LINK_SECONDS,

    /** Size and type of an uploaded draft, or null if it isn't there. */
    async head(key: string): Promise<{ size: number; contentType: string } | null> {
      const res = await aws.fetch(objectUrl(c, c.privateBucket, key), { method: "HEAD" });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`R2 HEAD ${res.status}`);
      return { size: Number(res.headers.get("content-length") ?? 0), contentType: res.headers.get("content-type") ?? "" };
    },

    async deleteDraft(key: string) {
      const res = await aws.fetch(objectUrl(c, c.privateBucket, key), { method: "DELETE" });
      if (!res.ok && res.status !== 404) throw new Error(`R2 DELETE ${res.status}`);
    },

    /** Copies a draft into the public bucket (server-side, no download) and returns its address. */
    async publish(draftKey: string, contentType: string): Promise<string> {
      const target = publicKeyFor(draftKey);
      const res = await aws.fetch(objectUrl(c, c.publicBucket, target), {
        method: "PUT",
        headers: {
          "x-amz-copy-source": `/${c.privateBucket}/${draftKey}`,
          "x-amz-metadata-directive": "REPLACE",
          "Content-Type": contentType,
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
      if (!res.ok) throw new Error(`R2 copy ${res.status}`);
      return `${c.publicBaseUrl}/${target}`;
    },
  };
}
