import type { Metadata } from "next";
import { seo } from "@/content/seo";
import { pageMetadata } from "@/lib/seo";
import { ProjectStack } from "@/components/ProjectStack/ProjectStack";
import { SiteChrome } from "@/components/SiteChrome";
import { portfolio } from "@/content/portfolio";
import styles from "./page.module.css";

export const metadata: Metadata = pageMetadata({ ...seo.pages.home, path: "/", absoluteTitle: true });

export default function HomePage() {
  return (
    // data-loading: only the loader shows until the carousel's intro starts (see globals.css).
    <main className={styles.home} data-loading="" data-carousel="">
      <noscript>
        <style>{"main[data-loading] [data-chrome]{opacity:1;visibility:visible}"}</style>
      </noscript>
      <span id="content" className="skip-target" tabIndex={-1} />
      <ProjectStack items={portfolio} />
      <SiteChrome title="Home" />
    </main>
  );
}
