import type { ReactNode } from "react";
import Link from "next/link";
import { site, socials } from "@/content/site";
import { LetterSwap } from "./LetterSwap";
import { MenuCard } from "./MenuCard";
import { Rail, railHost } from "./Rail";
import styles from "./SiteChrome.module.css";

/**
 * Everything that sits on top of each page: the menu card, the page title and location
 * along the top, and the copyright and social links along the bottom.
 * `crumb` turns the title into the template's breadcrumb, e.g. "Selected Work > Coastline".
 * `aside` fills the column between title and location (the template's About "My services" list).
 *
 * Content pages render <SiteHeader> before their content and <SiteFooter> after it, so the
 * page title (h1) comes first for screen readers. Visually nothing changes: both are fixed.
 */
export function SiteChrome(props: SiteHeaderProps) {
  return (
    <>
      <SiteHeader {...props} />
      <SiteFooter />
    </>
  );
}

type SiteHeaderProps = {
  title: string;
  crumb?: { label: string; href: string };
  aside?: ReactNode;
};

export function SiteHeader({
  title,
  crumb,
  aside,
}: SiteHeaderProps) {
  return (
    <>
      <MenuCard />
      <header className={styles.header} data-aside={aside ? "" : undefined} data-chrome="">
        <span className={styles.cardSpace} aria-hidden="true" />
        <div className={`${styles.titleRow} ${crumb ? styles.enter : ""}`}>
          {crumb ? (
            <>
              <Link href={crumb.href} className={`${railHost} ${styles.crumb}`}>
                {crumb.label}
                <Rail />
              </Link>
              <span className={styles.sep} aria-hidden="true">
                &gt;
              </span>
            </>
          ) : null}
          <h1 className={styles.title}>{title}</h1>
        </div>
        {aside ? <div className={styles.aside}>{aside}</div> : null}
        <p className={styles.location}>{site.location}</p>
      </header>
    </>
  );
}

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <>
      <footer className={styles.footer} data-chrome="">
        <p className={styles.copy}>
          <span>{site.name}</span> <span className={styles.role}>{site.role}</span>{" "}
          <span>© {year}. All rights reserved</span>
        </p>
        <ul className={styles.socials}>
          {socials.map((s) => (
            <li key={s.label}>
              <a
                href={s.href}
                {...(s.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              >
                <LetterSwap text={s.label} />
                {s.href.startsWith("http") ? <span className="sr-only"> (opens in a new tab)</span> : null}
              </a>
            </li>
          ))}
          <li className={styles.credit}>
            <a href={site.websiteCreditUrl} target="_blank" rel="noopener noreferrer">
              <LetterSwap text="Website by Sairah González" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
        </ul>
      </footer>
    </>
  );
}
