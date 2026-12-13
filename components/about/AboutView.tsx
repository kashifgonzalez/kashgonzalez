"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { about } from "@/content/about";
import { placeholderBg, prefersReducedMotion } from "@/components/work/motion";
import Link from "next/link";
import { LetterSwap } from "@/components/LetterSwap";
import { Rail, railHost } from "@/components/Rail";
import styles from "./AboutView.module.css";

/**
 * About: a recreation of the template's About page. A full-screen portrait behind, a list
 * in the header row, "About me" on the left, a list on the right and a line in the centre.
 * Blocks rise in one after another (10px, 0.8s), in the template's order.
 */
const delay = (s: number) => ({ "--d": `${s}s` }) as CSSProperties;

/** The header-row list (the template's "My services"). Passed to SiteChrome as `aside`. */
export function AboutSpeciality() {
  const { label, items } = about.speciality;
  return (
    <div className={styles.stack}>
      <p className={`${styles.muted} ${styles.enter}`} style={delay(0.3)}>
        {label}
      </p>
      <ul className={styles.list}>
        {items.map((t, i) => (
          <li key={t} className={styles.enter} style={delay(0.36 + i * 0.06)}>
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AboutView() {
  const { heading, intro, availableFor, closing, cta, portrait } = about;

  // Portrait first, then any real candid / behind-the-scenes photos.
  const frames = [portrait, ...about.candid, ...about.behindTheScenes].filter((m, i) => i === 0 || m.src);
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    if (frames.length < 2 || prefersReducedMotion()) return;
    const id = window.setInterval(() => setFrame((f) => (f + 1) % frames.length), about.cycleSeconds * 1000);
    return () => window.clearInterval(id);
  }, [frames.length]);

  const right = 0.9;
  const ctaAt = right + 0.06 * (availableFor.items.length + 1);

  return (
    <div className={styles.page}>
      <div className={styles.backdrop} aria-hidden="true">
        {frames.map((m, i) => (
          <div
            key={i}
            className={styles.layer}
            data-on={i === frame}
            style={m.src ? undefined : { background: placeholderBg(28) }}
          >
            {m.src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={m.src}
                srcSet={m.srcSet}
                sizes="100vw"
                alt=""
                decoding="async"
                fetchPriority={i === 0 ? "high" : "low"}
                loading={i === 0 ? "eager" : "lazy"}
                style={{ objectPosition: m.focus ?? "50% 50%" }}
              />
            ) : null}
          </div>
        ))}
        {about.shade > 0 ? <div className={styles.shade} style={{ opacity: about.shade }} /> : null}
      </div>
      {portrait.src ? (
        <span className="sr-only" role="img" aria-label={portrait.alt} />
      ) : null}

      <div className={styles.body}>
        <section className={styles.left} aria-labelledby="about-heading">
          <h2 id="about-heading" className={`${styles.muted} ${styles.enter}`} style={delay(0.6)}>
            {heading}
          </h2>
          {intro.map((p, i) => (
            <p key={i} className={styles.enter} style={delay(0.7 + i * 0.09)}>
              {p}
            </p>
          ))}
        </section>

        <section className={styles.right} aria-labelledby="about-available">
          <h2 id="about-available" className={`${styles.muted} ${styles.enter}`} style={delay(right)}>
            {availableFor.label}
          </h2>
          <ul className={styles.list}>
            {availableFor.items.map((t, i) => (
              <li key={t} className={styles.enter} style={delay(right + 0.06 * (i + 1))}>
                {t}
              </li>
            ))}
          </ul>
          {cta ? (
            <p className={`${styles.cta} ${styles.enter}`} style={delay(ctaAt)}>
              <span>{cta.lead}</span>
              <Link href={cta.href} className={railHost}>
                <LetterSwap text={cta.label} />
                <Rail />
              </Link>
            </p>
          ) : null}
        </section>

        <p className={`${styles.closing} ${styles.enter}`} style={delay(ctaAt + 0.2)}>
          {closing.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </p>
      </div>

      {!portrait.src && portrait.label ? (
        <p className={`${styles.note} ${styles.enter}`} style={delay(0.3)} aria-hidden="true">
          {portrait.label}
        </p>
      ) : null}
    </div>
  );
}
