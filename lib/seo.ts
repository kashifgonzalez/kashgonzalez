/**
 * Site address, search-engine switch and the shared metadata builder.
 *
 * Environment settings (Vercel → Project → Settings → Environment Variables), read at build
 * time, so redeploy after changing them:
 *
 *   SITE_URL       The final address, e.g. https://www.example.com (no trailing slash).
 *                  Canonical links, social previews, the sitemap and robots.txt all use it.
 *                  Not set: on Vercel the project's production *.vercel.app address is used,
 *                  locally http://localhost:3000.
 *   SITE_INDEXING  "on" lets search engines index the site. Anything else (the default) keeps
 *                  every page out of search results. Preview deployments are never indexed.
 */
import type { Metadata } from "next";
import { seo } from "@/content/seo";
import { site } from "@/content/site";

function resolveSiteUrl(): string {
  const explicit = process.env.SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel.replace(/\/+$/, "")}`;
  return "http://localhost:3000";
}

export const SITE_URL = resolveSiteUrl();

export const INDEXABLE =
  process.env.SITE_INDEXING?.trim().toLowerCase() === "on" &&
  (process.env.VERCEL_ENV ?? "production") === "production";

export const absoluteUrl = (path: string) => new URL(path, `${SITE_URL}/`).toString();

type Image = { src: string; width?: number; height?: number; alt: string };

/**
 * Full metadata for one page. Next.js replaces (rather than merges) `openGraph` and `twitter`
 * per page, so every page builds the complete set here.
 */
export function pageMetadata({
  title,
  description,
  path,
  absoluteTitle = false,
  image = seo.shareImage,
  noindex = false,
}: {
  title: string;
  description: string;
  /** Path of the page, e.g. "/work". Becomes the canonical URL. */
  path: string;
  /** The home title is used as is, without the " | Kashif Gonzalez" ending. */
  absoluteTitle?: boolean;
  image?: Image;
  /** Keep this page out of search results even once the site is indexable (e.g. placeholders). */
  noindex?: boolean;
}): Metadata {
  const fullTitle = absoluteTitle ? title : `${title} | ${seo.fullName}`;
  const images = [{ url: image.src, width: image.width, height: image.height, alt: image.alt }];
  const index = INDEXABLE && !noindex;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    robots: index ? { index: true, follow: true } : { index: false, follow: INDEXABLE, nocache: true },
    openGraph: {
      type: "website",
      siteName: seo.fullName,
      locale: "en_GB",
      url: path,
      title: fullTitle,
      description,
      images,
    },
    twitter: { card: "summary_large_image", title: fullTitle, description, images },
  };
}

/** Structured data (schema.org) describing Kashif and the site. Only real, provided facts. */
export function structuredData() {
  const person = {
    "@type": "Person",
    "@id": `${SITE_URL}/#person`,
    name: seo.fullName,
    alternateName: seo.alternateName,
    jobTitle: site.role,
    description: seo.pages.home.description,
    url: `${SITE_URL}/`,
    email: `mailto:${site.email}`,
    sameAs: [site.instagram],
    homeLocation: { "@type": "Country", name: site.location },
    knowsAbout: [
      "Travel content creation",
      "Cinematic travel videography",
      "Travel photography",
      "Hospitality content",
      "Destination storytelling",
    ],
  };
  const website = {
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    url: `${SITE_URL}/`,
    name: seo.fullName,
    alternateName: `${seo.alternateName}: ${site.role}`,
    description: seo.pages.home.description,
    inLanguage: "en-GB",
    publisher: { "@id": `${SITE_URL}/#person` },
  };
  return { "@context": "https://schema.org", "@graph": [person, website] };
}
