"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { cta, nav, site } from "@/content/site";
import { LetterSwap } from "./LetterSwap";
import { Rail, railHost } from "./Rail";
import { Media } from "./media/Media";
import { playUiTick } from "./ProjectStack/tick";
import { workConfig } from "./work/config";
import styles from "./MenuCard.module.css";

/** The light card in the top-left: portrait, name, role, menu toggle and the fold-out navigation. */
export function MenuCard() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const cardRef = useRef<HTMLDivElement>(null);
  const navId = useId();

  // Close on route change, outside click and Escape.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const isExternal = cta.href.startsWith("mailto:") || cta.href.startsWith("http");

  return (
    <div ref={cardRef} className={styles.card} data-open={open} data-chrome="">
      {/* The link is named by its visible text (name and role), so screen readers and voice control
          ("click Kash Gonzalez") match what's on screen. The portrait beside the name is decorative
          here (empty alt), so the name isn't read twice. */}
      <Link href="/" className={styles.identity}>
        <span className={styles.portrait}>
          <Media src={site.portrait.src} srcSet={site.portrait.srcSet} sizes="96px" alt="" fill priority />
        </span>
        <span className={styles.text}>
          <span className={styles.name}>{site.name}</span>
          {/* Break after "Creator" so the role sits on two even lines. */}
          <span className={styles.role}>
            {site.role.replace(/\s*&\s*/, "\n& ").split("\n").map((line, i) => (
              <span key={i} style={{ display: "block" }}>{line}</span>
            ))}
          </span>
        </span>
      </Link>

      <div className={styles.bar}>
        <button
          type="button"
          className={styles.toggle}
          aria-label="Toggle menu"
          aria-expanded={open}
          aria-controls={navId}
          onClick={() => {
            const snd = workConfig.sound;
            // A subtle knock as the menu opens (not when it closes), in the same room as the carousels.
            if (!open && snd.enabled && snd.menuVolume > 0) playUiTick(snd.menuVolume, snd.reverb);
            setOpen(!open);
          }}
        >
          <LetterSwap text="Menu" />
          <span className={styles.icon} aria-hidden="true" />
        </button>
        {isExternal ? (
          <a className={styles.cta} href={cta.href}>
            <LetterSwap text={cta.label} />
          </a>
        ) : (
          <Link className={styles.cta} href={cta.href}>
            <LetterSwap text={cta.label} />
          </Link>
        )}
      </div>

      <div className={styles.fold}>
        <nav id={navId} className={styles.nav} aria-label="Main" inert={!open}>
          {nav.map((item, i) => (
            <Link
              key={item.href}
              href={item.href}
              className={`${styles.link} ${railHost}`}
              style={{ ["--i" as string]: i }}
              aria-current={
                pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`)) ? "page" : undefined
              }
            >
              <LetterSwap text={item.label} />
              <Rail />
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
