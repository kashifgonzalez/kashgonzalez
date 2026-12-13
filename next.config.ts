import type { NextConfig } from "next";

// Same rule as lib/seo.ts: search engines only once SITE_INDEXING=on, and never on previews.
const indexable =
  process.env.SITE_INDEXING?.trim().toLowerCase() === "on" &&
  (process.env.VERCEL_ENV ?? "production") === "production";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  async headers() {
    return [
      // Until launch: a "keep out of search results" header on every response, as well as
      // the robots.txt block and the noindex tags in each page.
      ...(indexable ? [] : [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }]),
      {
        // Files made by `npm run media` carry a content fingerprint in their name
        // (photo-01-1600.a1b2c3d4.webp), so a changed file always gets a new name and
        // browsers/the CDN can keep each one for a year.
        source: "/media/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        // Basic hardening for every page; nothing here changes how the site looks or works.
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
