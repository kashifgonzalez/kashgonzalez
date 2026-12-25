/**
 * PORTFOLIO DATA: the one place to add, remove, reorder or feature work.
 *
 * The homepage carousel, the Selected Work index and every project page all read from
 * `projects` below. Order on the site = `order` (lowest first) where set, otherwise the
 * order of the array.
 *
 * Adding real media (full guide: MEDIA.md)
 *   1. Drop the originals into /media-source/projects/<project-id>/ using the naming rules.
 *   2. Run `npm run media`: it optimises them into /public/media and records their sizes.
 *   3. Point the entry at them by name (path inside media-source, no extension):
 *        featuredVideo: media("projects/lisbon/reel-01", "Tram climbing a hill at dusk"),
 *        photos: [media("projects/lisbon/photo-01", "Rooftops of Alfama at sunrise")],
 *   4. Remove `placeholder: true` from the project.
 *
 * Every field marked optional can simply be left out; pages adapt to what's there.
 * These are independently created travel pieces: don't add client names, destinations
 * or results that aren't real.
 */

import { media } from "./media";

export { media };

export type MediaType = "image" | "video";

/** One photo or video. An empty `src` draws a clearly labelled placeholder of the same shape. */
export type MediaAsset = {
  type: MediaType;
  src: string;
  /** Still frame for videos: shown before playback and wherever a still is needed. */
  poster?: string;
  /** Pixel size of the original (only the ratio matters). */
  width: number;
  height: number;
  /** What is in the shot, for screen readers. */
  alt: string;
  /** Short text drawn on placeholders, e.g. "Reel 9:16". */
  label?: string;
  /** Responsive versions of a photo ("url 640w, url 1080w, …"); filled in by npm run media. */
  srcSet?: string;
  /** Same for a video's poster. */
  posterSrcSet?: string;
  /** Short, light, muted loop used for previews (carousel, Work list); full file plays in the viewer. */
  preview?: string;
};

/** Categories, in the order the Work filters show them. Only categories with work appear. */
export const categories = [
  "Cinematic Reel",
  "Destination Story",
  "Hospitality",
  "Photography",
  "Experience",
] as const;
export type Category = (typeof categories)[number];

export type Project = {
  /** Unique id; the project page lives at /work/<slug>. */
  slug: string;
  title: string;
  category: Category;
  /** Destination, e.g. "Lisbon, Portugal". Only real places Kash filmed. */
  destination?: string;
  /** e.g. "2026". */
  year?: string;
  /** One or two short sentences. */
  description?: string;
  /** Featured image: homepage card, Work preview and project-page backdrop (videos use their
   *  poster). Optional: falls back to the featured video, then the first photo. */
  cover?: MediaAsset;
  /** Opens first in the project's gallery. */
  featuredVideo?: MediaAsset;
  videos?: MediaAsset[];
  photos?: MediaAsset[];
  /** Set false to keep a project off the homepage carousel (it stays in Work). */
  onHome?: boolean;
  /** Position on the site, lowest first. Optional; without it the array order is used. */
  order?: number;
  /** True while this entry is still a stand-in. */
  placeholder?: boolean;
};

// --- helpers for writing entries ----------------------------------------------------------

export const photo = (src: string, width: number, height: number, alt: string): MediaAsset => ({
  type: "image",
  src,
  width,
  height,
  alt,
});

export const video = (
  src: string,
  poster: string,
  width: number,
  height: number,
  alt: string,
): MediaAsset => ({ type: "video", src, poster, width, height, alt });

/** Temporary stand-ins at realistic sizes. Swap them for photo()/video() when media arrives. */
const ph = {
  reel: (n: number): MediaAsset => ({
    type: "video",
    src: "",
    width: 1080,
    height: 1920,
    alt: `Placeholder for vertical reel ${n}`,
    label: `Placeholder · Reel ${n} · 9:16`,
  }),
  film: (n: number): MediaAsset => ({
    type: "video",
    src: "",
    width: 1920,
    height: 1080,
    alt: `Placeholder for landscape film ${n}`,
    label: `Placeholder · Film ${n} · 16:9`,
  }),
  landscape: (n: number): MediaAsset => ({
    type: "image",
    src: "",
    width: 3000,
    height: 2000,
    alt: `Placeholder for landscape photo ${n}`,
    label: `Placeholder · Photo ${n} · 3:2`,
  }),
  portrait: (n: number): MediaAsset => ({
    type: "image",
    src: "",
    width: 2400,
    height: 3000,
    alt: `Placeholder for portrait photo ${n}`,
    label: `Placeholder · Photo ${n} · 4:5`,
  }),
};

// --- the work -------------------------------------------------------------------------------

const entries: Project[] = [
  {
    slug: "albania",
    title: "Albania",
    category: "Destination Story",
    description: "From the patterned dome of a mosque to a boat threading its way between steep green mountains, a journey through Albania.",
    featuredVideo: media("projects/albania/film", "A traveller beside a mountain river in Albania"),
  },
  {
    slug: "meliden-sunset",
    title: "Meliden Sunset",
    destination: "North Wales",
    category: "Cinematic Reel",
    description: "A walk above Meliden at dusk, following the last light across the fields and out to sea.",
    featuredVideo: media("projects/meliden-sunset/film", "Two people on a hill above Meliden as the sun sets over the coast"),
  },
  {
    slug: "coastline",
    title: "Coastline",
    category: "Cinematic Reel",
    cover: ph.reel(1),
    featuredVideo: ph.reel(1),
    videos: [ph.reel(2), ph.reel(3)],
    photos: [ph.landscape(1), ph.portrait(2), ph.landscape(3)],
    placeholder: true,
  },
  {
    slug: "mountain-stay",
    title: "Mountain Stay",
    category: "Hospitality",
    cover: ph.landscape(1),
    featuredVideo: ph.reel(1),
    photos: [ph.landscape(1), ph.portrait(2), ph.portrait(3), ph.landscape(4)],
    placeholder: true,
  },
  {
    slug: "old-town",
    title: "Old Town",
    category: "Destination Story",
    cover: ph.reel(1),
    featuredVideo: ph.reel(1),
    videos: [ph.film(2)],
    photos: [ph.portrait(1), ph.landscape(2), ph.portrait(3)],
    placeholder: true,
  },
  {
    slug: "golden-hour",
    title: "Golden Hour",
    category: "Photography",
    cover: ph.landscape(1),
    photos: [ph.landscape(1), ph.portrait(2), ph.landscape(3), ph.portrait(4), ph.landscape(5)],
    placeholder: true,
  },
  {
    slug: "villa-retreat",
    title: "Villa Retreat",
    category: "Hospitality",
    cover: ph.reel(1),
    featuredVideo: ph.reel(1),
    videos: [ph.reel(2)],
    photos: [ph.landscape(1), ph.landscape(2), ph.portrait(3)],
    placeholder: true,
  },
  {
    slug: "harbour-walk",
    title: "Harbour Walk",
    category: "Experience",
    cover: ph.reel(1),
    featuredVideo: ph.reel(1),
    photos: [ph.portrait(1), ph.landscape(2)],
    placeholder: true,
  },
  {
    slug: "desert-road",
    title: "Desert Road",
    category: "Photography",
    cover: ph.landscape(1),
    photos: [ph.landscape(1), ph.landscape(2), ph.portrait(3), ph.landscape(4)],
    placeholder: true,
  },
  {
    slug: "city-lights",
    title: "City Lights",
    category: "Cinematic Reel",
    cover: ph.reel(1),
    featuredVideo: ph.reel(1),
    videos: [ph.reel(2), ph.film(3)],
    photos: [ph.landscape(1)],
    placeholder: true,
  },
];

// --- derived helpers (no need to edit) --------------------------------------------------------

/** All projects in display order. */
export const projects: Project[] = entries
  .map((p, i) => ({ p, i }))
  .sort((a, b) => (a.p.order ?? a.i) - (b.p.order ?? b.i) || a.i - b.i)
  .map(({ p }) => p);

const blank: MediaAsset = { type: "image", src: "", width: 3, height: 2, alt: "", label: "Placeholder" };

/** The featured image of a project, with sensible fallbacks. */
export function coverOf(p: Project): MediaAsset {
  return p.cover ?? p.featuredVideo ?? p.videos?.[0] ?? p.photos?.[0] ?? { ...blank, alt: p.title };
}

export const projectHref = (p: Project) => `/work/${p.slug}`;

export function getProject(slug: string): Project | undefined {
  return projects.find((p) => p.slug === slug);
}

/** The still image for an asset: the poster for videos, the file itself for photos. */
export function stillOf(a: MediaAsset | undefined): string {
  if (!a) return "";
  return a.type === "video" ? a.poster || "" : a.src;
}

/** Responsive versions of that still, for <img srcset>. */
export function stillSetOf(a: MediaAsset | undefined): string | undefined {
  if (!a) return undefined;
  return (a.type === "video" ? a.posterSrcSet : a.srcSet) || undefined;
}

/** The smallest version of a srcset at least `minWidth` px wide (or the largest there is). */
export function pickFromSet(set: string | undefined, fallback: string, minWidth: number): string {
  if (!set) return fallback;
  const opts = set
    .split(",")
    .map((s) => s.trim().split(/\s+/))
    .map(([url, w]) => ({ url, w: parseInt(w, 10) || 0 }))
    .filter((o) => o.url)
    .sort((a, b) => a.w - b.w);
  return (opts.find((o) => o.w >= minWidth) ?? opts[opts.length - 1])?.url || fallback;
}

/** Still image of an asset sized for a box `minWidth` px wide. */
export const stillAt = (a: MediaAsset | undefined, minWidth: number) =>
  pickFromSet(stillSetOf(a), stillOf(a), minWidth);

/** What to play for muted preview loops: the light preview file if there is one. */
export const loopOf = (a: MediaAsset | undefined) => (a?.type === "video" ? a.preview || a.src : "");

export const aspectOf = (a: MediaAsset) => (a.width > 0 && a.height > 0 ? a.width / a.height : 1);

/** Everything in a project's gallery, in order: featured video, other videos, photos. */
export function galleryOf(p: Project): MediaAsset[] {
  const list = [
    ...(p.featuredVideo ? [p.featuredVideo] : []),
    ...(p.videos ?? []),
    ...(p.photos ?? []),
  ];
  return list.length ? list : [coverOf(p)];
}

/** Categories that actually have work, in the fixed order above. */
export function usedCategories(list: Project[] = projects): Category[] {
  return categories.filter((c) => list.some((p) => p.category === c));
}

/** Stable placeholder tint per project, matching the carousel's placeholder cards. */
export function placeholderHue(slug: string): number {
  const i = Math.max(0, projects.findIndex((p) => p.slug === slug));
  return (i * 47) % 360;
}

// --- homepage carousel view of the same data ----------------------------------------------

export type PortfolioItem = {
  slug: string;
  title: string;
  category: string;
  type: MediaType;
  src: string;
  poster?: string;
  /** Responsive versions of the still (poster for videos). */
  stillSet?: string;
  /** Muted loop for the centre card (preview file, else the full video). */
  loop?: string;
  aspect: number;
  alt: string;
  href?: string;
  placeholder?: boolean;
};

export const portfolio: PortfolioItem[] = projects
  .filter((p) => p.onHome !== false)
  .map((p) => ({ p, c: coverOf(p) }))
  .map(({ p, c }) => ({
    slug: p.slug,
    title: p.title,
    category: p.category,
    type: c.type,
    src: c.src,
    poster: c.poster,
    stillSet: stillSetOf(c),
    loop: loopOf(c) || undefined,
    aspect: aspectOf(c),
    alt: c.alt,
    href: projectHref(p),
    placeholder: p.placeholder,
  }));

/** The still image the carousel should use for an item (poster for video, src for image). */
export function stillFor(item: PortfolioItem, minWidth = 0): string {
  const still = item.type === "video" ? item.poster || "" : item.src;
  return minWidth ? pickFromSet(item.stillSet, still, minWidth) : still;
}
