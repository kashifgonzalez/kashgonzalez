import fs from "node:fs";
import path from "node:path";
import type { MetadataRoute } from "next";
import { seo } from "@/content/seo";
import { site } from "@/content/site";

/**
 * /manifest.webmanifest: name and colours used when the site is saved to a phone's home screen.
 * The icons are listed only once `npm run icons` has made them (after the favicon is approved).
 */
export default function manifest(): MetadataRoute.Manifest {
  const has = (f: string) => fs.existsSync(path.join(process.cwd(), "public", "icons", f));
  const icons: MetadataRoute.Manifest["icons"] = [192, 512]
    .filter((s) => has(`icon-${s}.png`))
    .map((s) => ({ src: `/icons/icon-${s}.png`, sizes: `${s}x${s}`, type: "image/png" }));
  return {
    name: `${seo.fullName}: ${site.role}`,
    short_name: seo.alternateName,
    description: seo.pages.home.description,
    start_url: "/",
    display: "browser",
    background_color: "#000000",
    theme_color: "#000000",
    icons,
  };
}
