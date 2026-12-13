import type { Metadata } from "next";
import { seo } from "@/content/seo";
import { pageMetadata } from "@/lib/seo";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { ContactView } from "@/components/contact/ContactView";
import styles from "../page.module.css";

export const metadata: Metadata = pageMetadata({ ...seo.pages.contact, path: "/contact" });

export default function ContactPage() {
  return (
    <main className={styles.home}>
      <SiteHeader title="Contact" />
      <span id="content" className="skip-target" tabIndex={-1} />
      <ContactView />
      <SiteFooter />
    </main>
  );
}
