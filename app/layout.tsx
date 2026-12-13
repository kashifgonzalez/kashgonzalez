import type { Metadata, Viewport } from "next";
import { DM_Mono, Fragment_Mono } from "next/font/google";
import { seo } from "@/content/seo";
import { site } from "@/content/site";
import { SITE_URL, pageMetadata, structuredData } from "@/lib/seo";
import "./globals.css";

const dmMono = DM_Mono({
  subsets: ["latin"],
  weight: "500",
  variable: "--font-dm-mono",
  display: "swap",
});

const fragmentMono = Fragment_Mono({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-fragment-mono",
  display: "swap",
});

const home = seo.pages.home;

/** Defaults for every page; each page sets its own title, description and canonical URL. */
export const metadata: Metadata = {
  ...pageMetadata({ ...home, path: "/", absoluteTitle: true }),
  metadataBase: new URL(SITE_URL),
  title: { default: home.title, template: `%s | ${seo.fullName}` },
  applicationName: seo.fullName,
  authors: [{ name: seo.fullName, url: site.instagram }],
  creator: seo.fullName,
  formatDetection: { telephone: false, address: false, email: false },
};

// <script type="application/ld+json">: "<" escaped so text can never close the tag.
const jsonLd = JSON.stringify(structuredData()).replace(/</g, "\\u003c");

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={`${dmMono.variable} ${fragmentMono.variable}`}>
      <body>
        <a className="skip-link" href="#content">
          Skip to content
        </a>
        {children}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      </body>
    </html>
  );
}
