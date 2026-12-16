/**
 * CONTENT LOADER: where public pages will get their projects from.
 *
 *   const list = await getPublishedProjects();
 *
 * Returns exactly the `Project` objects the components already use, so switching a page over
 * changes nothing on screen.
 *
 *   CMS_CONTENT unset (default)  → the local files in content/portfolio.ts, as today.
 *   CMS_CONTENT=on               → published snapshots from Supabase, read with the public key
 *                                  (visitors' role: published content only), cached and tagged
 *                                  so Publish refreshes just the affected pages.
 *   Supabase unreachable/paused  → the last cached version keeps being served; if there's
 *                                  none yet, the local files.
 *
 * Phase 8B builds and tests this; the pages switch to it in Phase 8C, once there is published
 * content to compare against.
 */
import "server-only";
import { unstable_cache } from "next/cache";
import { projects as localProjects, type Project } from "@/content/portfolio";
import { cmsContentEnabled, supabaseConfig } from "./env";

export const TAGS = {
  /** Anything that lists projects: homepage carousel, Work index, sitemap. */
  projects: "cms:projects",
  project: (slug: string) => `cms:project:${slug}`,
  slots: "cms:slots",
} as const;

type Row = { key: string; payload: Project; sort_order: number };

async function fetchPublications(query: string, tags: string[]): Promise<Row[]> {
  const c = supabaseConfig();
  if (!c) throw new Error("Supabase not configured");
  const res = await fetch(`${c.url}/rest/v1/publications?${query}`, {
    headers: { apikey: c.publishableKey, Accept: "application/json" },
    // Cached until Publish revalidates one of these tags (or for a day at most, as a safety net).
    next: { tags, revalidate: 86400 },
    signal: AbortSignal.timeout(5000),
  });
  // A paused free Supabase project answers HTTP 540; anything non-2xx keeps the last good copy.
  if (!res.ok) throw new Error(`Supabase publications ${res.status}`);
  return res.json();
}

/** Only well-formed project snapshots get through to the components. */
function isProject(v: unknown): v is Project {
  const p = v as Project;
  return !!p && typeof p.slug === "string" && typeof p.title === "string" && typeof p.category === "string";
}

const loadAll = unstable_cache(
  async () => {
    const rows = await fetchPublications("select=key,payload,sort_order&kind=eq.project&order=sort_order.asc,key.asc", [TAGS.projects]);
    return rows.map((r) => r.payload).filter(isProject);
  },
  ["cms-projects"],
  { tags: [TAGS.projects], revalidate: 86400 },
);

export async function getPublishedProjects(): Promise<Project[]> {
  if (!cmsContentEnabled()) return localProjects;
  try {
    return await loadAll();
  } catch (e) {
    console.error("CMS: using local content, published projects unavailable:", (e as Error).message);
    return localProjects;
  }
}

export async function getPublishedProject(slug: string): Promise<Project | undefined> {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return undefined;
  if (!cmsContentEnabled()) return localProjects.find((p) => p.slug === slug);
  const loadOne = unstable_cache(
    async () => {
      const rows = await fetchPublications(`select=key,payload,sort_order&key=eq.project:${slug}`, [TAGS.projects, TAGS.project(slug)]);
      return rows.map((r) => r.payload).find(isProject) ?? null;
    },
    ["cms-project", slug],
    { tags: [TAGS.projects, TAGS.project(slug)], revalidate: 86400 },
  );
  try {
    return (await loadOne()) ?? undefined;
  } catch (e) {
    console.error(`CMS: using local content for ${slug}:`, (e as Error).message);
    return localProjects.find((p) => p.slug === slug);
  }
}
