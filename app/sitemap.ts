import type { MetadataRoute } from "next";
import { projects } from "@/content/portfolio";
import { absoluteUrl } from "@/lib/seo";

/**
 * /sitemap.xml: the main pages plus every finished project. Placeholder projects are left out
 * (they're also marked noindex), so only real work is offered to search engines.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), changeFrequency: "monthly", priority: 1 },
    { url: absoluteUrl("/work"), changeFrequency: "monthly", priority: 0.9 },
    { url: absoluteUrl("/services"), changeFrequency: "yearly", priority: 0.8 },
    { url: absoluteUrl("/about"), changeFrequency: "yearly", priority: 0.7 },
    { url: absoluteUrl("/contact"), changeFrequency: "yearly", priority: 0.7 },
  ];
  const work = projects
    .filter((p) => !p.placeholder)
    .map((p) => ({ url: absoluteUrl(`/work/${p.slug}`), changeFrequency: "yearly" as const, priority: 0.6 }));
  return [...pages, ...work];
}
