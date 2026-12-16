/**
 * CMS settings, read from environment variables on the server only (none are NEXT_PUBLIC_,
 * so none can reach a visitor's browser). See .env.example and CMS-PLAN.md § Account setup.
 *
 * Everything is optional: with nothing set, the public site runs from the local content
 * files exactly as before, and /admin explains that it isn't set up yet.
 */
import "server-only";

const read = (name: string) => process.env[name]?.trim() || "";

export type SupabaseConfig = { url: string; publishableKey: string };
export type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** Private bucket: every upload lands here first. Never publicly readable. */
  privateBucket: string;
  /** Public bucket: published media is copied here and served from publicBaseUrl. */
  publicBucket: string;
  /** e.g. https://media.yourdomain.com (no trailing slash). */
  publicBaseUrl: string;
};

/** Supabase project URL + publishable key (the browser-safe key; RLS decides what it can read). */
export function supabaseConfig(): SupabaseConfig | null {
  const url = read("SUPABASE_URL").replace(/\/+$/, "");
  const publishableKey = read("SUPABASE_PUBLISHABLE_KEY");
  if (!url || !publishableKey) return null;
  return { url, publishableKey };
}

export function r2Config(): R2Config | null {
  const c = {
    accountId: read("R2_ACCOUNT_ID"),
    accessKeyId: read("R2_ACCESS_KEY_ID"),
    secretAccessKey: read("R2_SECRET_ACCESS_KEY"),
    privateBucket: read("R2_PRIVATE_BUCKET"),
    publicBucket: read("R2_PUBLIC_BUCKET"),
    publicBaseUrl: read("R2_PUBLIC_BASE_URL").replace(/\/+$/, ""),
  };
  return Object.values(c).every(Boolean) ? c : null;
}

/** "on" makes the public pages read published CMS content (with the local files as fallback). */
export const cmsContentEnabled = () => read("CMS_CONTENT").toLowerCase() === "on" && !!supabaseConfig();
