import type { Metadata } from "next";
import { seo } from "@/content/seo";
import { pageMetadata } from "@/lib/seo";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { ServicesView } from "@/components/services/ServicesView";
import styles from "../page.module.css";

export const metadata: Metadata = pageMetadata({ ...seo.pages.services, path: "/services" });

export default function ServicesPage() {
  return (
    <main className={styles.home}>
      <SiteHeader title="Services" />
      <span id="content" className="skip-target" tabIndex={-1} />
      <ServicesView />
      <SiteFooter />
    </main>
  );
}
