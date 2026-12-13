import type { Metadata } from "next";
import { seo } from "@/content/seo";
import { pageMetadata } from "@/lib/seo";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { WorkIndex } from "@/components/work/WorkIndex";
import styles from "../page.module.css";

const intro = "A collection of cinematic moments, destinations and experiences captured through my lens.";

export const metadata: Metadata = pageMetadata({ ...seo.pages.work, path: "/work" });

export default function WorkPage() {
  return (
    <main className={styles.home}>
      <SiteHeader title="Selected Work" />
      <span id="content" className="skip-target" tabIndex={-1} />
      <WorkIndex intro={intro} />
      <SiteFooter />
    </main>
  );
}
