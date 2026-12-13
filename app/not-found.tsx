import type { Metadata } from "next";
import Link from "next/link";
import { LetterSwap } from "@/components/LetterSwap";
import { Rail, railHost } from "@/components/Rail";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import styles from "./page.module.css";
import nf from "./not-found.module.css";

/** Any address that doesn’t exist (including removed projects): a real 404, which Next.js
 *  also marks noindex. */
export const metadata: Metadata = {
  title: "Page not found",
  alternates: { canonical: null },
};

export default function NotFound() {
  return (
    <main className={styles.home}>
      <SiteHeader title="Not found" />
      <span id="content" className="skip-target" tabIndex={-1} />
      <p className={nf.message}>
        <span>This page doesn’t exist or has moved.</span>
        <Link href="/" className={railHost}>
          <LetterSwap text="Back to home" />
          <Rail />
        </Link>
      </p>
      <SiteFooter />
    </main>
  );
}
