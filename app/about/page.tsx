import type { Metadata } from "next";
import { seo } from "@/content/seo";
import { pageMetadata } from "@/lib/seo";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { AboutSpeciality, AboutView } from "@/components/about/AboutView";
import styles from "../page.module.css";

export const metadata: Metadata = pageMetadata({ ...seo.pages.about, path: "/about" });

export default function AboutPage() {
  return (
    <main className={styles.home}>
      <SiteHeader title="About" aside={<AboutSpeciality />} />
      <span id="content" className="skip-target" tabIndex={-1} />
      <AboutView />
      <SiteFooter />
    </main>
  );
}
