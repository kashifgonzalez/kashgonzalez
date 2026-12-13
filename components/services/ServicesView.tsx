"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { services } from "@/content/services";
import { loopOf, stillAt, stillOf, stillSetOf, type MediaAsset } from "@/content/portfolio";
import { canAutoplayPreview, placeholderBg } from "@/components/work/motion";
import Link from "next/link";
import { LetterSwap } from "@/components/LetterSwap";
import { Rail, railHost } from "@/components/Rail";
import styles from "./ServicesView.module.css";

/**
 * Services: built from the template's About page (full-screen backdrop, text blocks on the
 * header's column grid, 42% down the screen). Each numbered service is a row; hovering one
 * dims the others, as in the Work list, and fades the backdrop to that service's media.
 * Everything is readable without hovering, so touch and keyboard lose nothing.
 */
const hueOf = (i: number) => (200 + i * 47) % 360;
const delay = (s: number) => ({ "--d": `${s}s` }) as CSSProperties;

function Still({ media, play }: { media: MediaAsset; play: boolean }) {
  if (!media.src) return null;
  if (media.type === "video" && play) {
    return <video src={loopOf(media)} poster={stillAt(media, 1920) || undefined} muted loop playsInline autoPlay preload="none" />;
  }
  const still = stillOf(media);
  // eslint-disable-next-line @next/next/no-img-element
  return still ? <img src={still} srcSet={stillSetOf(media)} sizes="100vw" alt="" decoding="async" loading="lazy" /> : null;
}

export function ServicesView() {
  const { heading, intro, items, cta } = services;
  const [active, setActive] = useState(0);
  const [hovering, setHovering] = useState(false);
  const [motionOk, setMotionOk] = useState(false);

  useEffect(() => setMotionOk(canAutoplayPreview()), []);

  const note = items[active]?.media;

  return (
    <div className={styles.page}>
      <div className={styles.backdrop} aria-hidden="true">
        {items.map((s, i) => (
          <div
            key={s.title}
            className={styles.layer}
            data-on={i === active}
            style={{ background: placeholderBg(hueOf(i)) }}
          >
            {s.media ? <Still media={s.media} play={motionOk && i === active} /> : null}
          </div>
        ))}
        <div className={styles.shade} />
      </div>

      <div className={styles.body}>
        <section className={styles.lead} aria-labelledby="services-heading">
          <h2 id="services-heading" className={styles.enter} style={delay(0.5)}>
            {heading}
          </h2>
          <p className={`${styles.muted} ${styles.enter}`} style={delay(0.59)}>
            {intro}
          </p>
          {cta ? (
            <p className={`${styles.cta} ${styles.enter}`} style={delay(0.68)}>
              <span className={styles.muted}>{cta.lead}</span>
              <Link href={cta.href} className={`${railHost} ${styles.ctaLink}`}>
                <LetterSwap text={cta.label} />
                <Rail />
              </Link>
            </p>
          ) : null}
        </section>

        <ol className={styles.list} data-hovering={hovering} onPointerLeave={() => setHovering(false)}>
          {items.map((s, i) => (
            <li
              key={s.title}
              className={`${styles.row} ${styles.enter}`}
              data-on={i === active}
              style={delay(0.65 + i * 0.09)}
              onPointerEnter={(e) => {
                if (e.pointerType !== "mouse") return;
                setActive(i);
                setHovering(true);
              }}
              onClick={() => setActive(i)}
            >
              <div className={styles.name}>
                <span className={styles.num}>{String(i + 1).padStart(2, "0")}</span>
                <h3 className={styles.title}>{s.title}</h3>
              </div>
              <p className={styles.desc}>{s.description}</p>
            </li>
          ))}
        </ol>
      </div>

      {note && !note.src && note.label ? (
        <p key={active} className={`${styles.note} ${styles.enter}`} style={delay(0)} aria-hidden="true">
          {note.label}
        </p>
      ) : null}
    </div>
  );
}
