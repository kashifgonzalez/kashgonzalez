import type { MetadataRoute } from "next";
import { INDEXABLE, absoluteUrl } from "@/lib/seo";

/**
 * /robots.txt. Until SITE_INDEXING is "on" (see lib/seo.ts) every crawler is asked to stay out;
 * pages also carry "noindex" for any that ignore robots.txt. Once on, everything is open
 * except the contact API, and the sitemap is listed.
 */
export default function robots(): MetadataRoute.Robots {
  if (!INDEXABLE) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin"] },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
