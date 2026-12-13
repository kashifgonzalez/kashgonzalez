/**
 * MEDIA LOOKUP: turns a short name into a ready-to-use photo or video.
 *
 *   media("projects/lisbon/reel-01", "Tram climbing a hill at dusk")
 *
 * The name is the file's path inside /media-source without its extension. `npm run media`
 * optimises everything in /media-source into /public/media and records each file's real
 * size, responsive versions, poster and preview in media-manifest.json, which is read here.
 * So you never type pixel sizes or file paths by hand, and nothing shifts while loading.
 *
 * A name that isn't in the manifest yet shows a labelled placeholder instead of breaking.
 */
import manifest from "./media-manifest.json";
import type { MediaAsset } from "./portfolio";

type Entry = {
  type: "image" | "video";
  src: string;
  width: number;
  height: number;
  srcSet?: string;
  poster?: string;
  posterSrcSet?: string;
  preview?: string;
};

const entries = manifest as Record<string, Entry>;

export function media(key: string, alt: string): MediaAsset {
  const e = entries[key.replace(/^\/+|\.[a-z0-9]+$/gi, "")];
  if (!e) {
    if (process.env.NODE_ENV !== "production") console.warn(`media(): "${key}" isn't in media-manifest.json yet. Run npm run media.`);
    return { type: "image", src: "", width: 3, height: 2, alt, label: `Missing · ${key}` };
  }
  return { ...e, alt };
}

/** True when a name has been processed (handy for optional extras). */
export const hasMedia = (key: string) => key.replace(/^\/+|\.[a-z0-9]+$/gi, "") in entries;
