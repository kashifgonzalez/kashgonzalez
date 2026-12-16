/**
 * PUBLISH: turns a project's working copy into the public snapshot, with no redeploy.
 *
 *   1. reads the project and its media (as the admin; the database checks two-step login),
 *   2. copies any not-yet-public files from the private bucket to the public one,
 *   3. writes the snapshot to `publications` in the exact shape the site's components use,
 *   4. refreshes only the pages that show it (its project page and the lists of projects).
 *
 * Unpublishing deletes the snapshot, so the page 404s and the project leaves every list.
 * Responsive photo sizes (variants) are added in Phase 8C with the photo uploader.
 */
import "server-only";
import { revalidateTag } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { MediaAsset, Project } from "@/content/portfolio";
import { TAGS } from "./content";
import type { R2 } from "./r2";

type MediaRow = {
  id: string;
  kind: "image" | "video";
  storage_key: string;
  content_type: string;
  width: number | null;
  height: number | null;
  alt: string;
  poster_id: string | null;
  preview_id: string | null;
  public_url: string | null;
  deleted_at: string | null;
};

type ProjectRow = {
  id: string;
  slug: string;
  title: string;
  category: Project["category"];
  destination: string | null;
  year: string | null;
  description: string | null;
  on_home: boolean;
  sort_order: number;
  cover_media_id: string | null;
  featured_video_id: string | null;
};

export class PublishError extends Error {
  constructor(
    public code: string,
    public status = 400,
  ) {
    super(code);
  }
}

function refresh(slug: string) {
  revalidateTag(TAGS.projects, "max");
  revalidateTag(TAGS.project(slug), "max");
}

export async function unpublishProject(db: SupabaseClient, slug: string, status: "draft" | "hidden" = "hidden") {
  const { error: delError } = await db.from("publications").delete().eq("key", `project:${slug}`);
  if (delError) throw new PublishError("database", 500);
  const { error } = await db.from("projects").update({ status }).eq("slug", slug);
  if (error) throw new PublishError("database", 500);
  refresh(slug);
}

export async function publishProject(db: SupabaseClient, storage: R2, slug: string): Promise<Project> {
  const { data: p, error } = await db
    .from("projects")
    .select("id, slug, title, category, destination, year, description, on_home, sort_order, cover_media_id, featured_video_id")
    .eq("slug", slug)
    .is("deleted_at", null)
    .maybeSingle<ProjectRow>();
  if (error) throw new PublishError("database", 500);
  if (!p) throw new PublishError("not_found", 404);

  const { data: gallery, error: gError } = await db
    .from("project_media")
    .select("media_id, role, sort_order")
    .eq("project_id", p.id)
    .order("sort_order");
  if (gError) throw new PublishError("database", 500);

  // Every media row this project needs, including video posters and preview loops.
  const ids = new Set<string>([p.cover_media_id, p.featured_video_id, ...(gallery ?? []).map((g) => g.media_id)].filter(Boolean) as string[]);
  const rows = new Map<string, MediaRow>();
  for (let round = 0; round < 2 && ids.size > rows.size; round++) {
    const want = [...ids].filter((id) => !rows.has(id));
    const { data, error: mError } = await db
      .from("media")
      .select("id, kind, storage_key, content_type, width, height, alt, poster_id, preview_id, public_url, deleted_at")
      .in("id", want);
    if (mError) throw new PublishError("database", 500);
    for (const m of (data ?? []) as MediaRow[]) {
      if (m.deleted_at) throw new PublishError("media_in_trash", 409);
      rows.set(m.id, m);
      if (m.poster_id) ids.add(m.poster_id);
      if (m.preview_id) ids.add(m.preview_id);
    }
  }
  if (rows.size < ids.size) throw new PublishError("media_missing", 409);

  // Copy drafts to the public bucket (once per file; the address never changes afterwards).
  for (const m of rows.values()) {
    if (m.public_url) continue;
    const url = await storage.publish(m.storage_key, m.content_type);
    const { error: uError } = await db.from("media").update({ public_url: url, published_at: new Date().toISOString() }).eq("id", m.id);
    if (uError) throw new PublishError("database", 500);
    m.public_url = url;
  }

  const asset = (id: string | null): MediaAsset | undefined => {
    const m = id ? rows.get(id) : undefined;
    if (!m?.public_url) return undefined;
    const poster = m.poster_id ? rows.get(m.poster_id)?.public_url ?? undefined : undefined;
    const preview = m.preview_id ? rows.get(m.preview_id)?.public_url ?? undefined : undefined;
    return {
      type: m.kind,
      src: m.public_url,
      width: m.width ?? 1,
      height: m.height ?? 1,
      alt: m.alt,
      ...(poster ? { poster } : {}),
      ...(preview ? { preview } : {}),
    };
  };
  const list = (role: "photo" | "video") =>
    (gallery ?? []).filter((g) => g.role === role).map((g) => asset(g.media_id)).filter(Boolean) as MediaAsset[];

  const project: Project = {
    slug: p.slug,
    title: p.title,
    category: p.category,
    ...(p.destination ? { destination: p.destination } : {}),
    ...(p.year ? { year: p.year } : {}),
    ...(p.description ? { description: p.description } : {}),
    cover: asset(p.cover_media_id),
    featuredVideo: asset(p.featured_video_id),
    videos: list("video"),
    photos: list("photo"),
    onHome: p.on_home,
    order: p.sort_order,
  };
  if (!project.cover && !project.featuredVideo && !project.photos?.length) throw new PublishError("no_media", 422);

  const { error: pubError } = await db
    .from("publications")
    .upsert({ key: `project:${p.slug}`, kind: "project", payload: project, sort_order: p.sort_order, published_at: new Date().toISOString() });
  if (pubError) throw new PublishError("database", 500);
  const { error: sError } = await db.from("projects").update({ status: "published", published_at: new Date().toISOString() }).eq("id", p.id);
  if (sError) throw new PublishError("database", 500);

  refresh(p.slug);
  return project;
}
