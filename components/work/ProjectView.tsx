"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  aspectOf,
  galleryOf,
  placeholderHue,
  stillOf,
  stillSetOf,
  coverOf,
  type MediaAsset,
  type Project,
} from "@/content/portfolio";
import { LetterSwap } from "@/components/LetterSwap";
import { MediaViewer } from "./MediaViewer";
import { ProjectGallery } from "./ProjectGallery";
import { placeholderBg } from "./motion";
import styles from "./ProjectView.module.css";

/**
 * One project, laid out like the template's project page:
 * full-screen backdrop (dimmed) · category and location above the strip ·
 * the horizontal gallery · short description and a play/view action below.
 * Every text field is optional; missing ones simply leave their slot empty.
 */
export function ProjectView({ project }: { project: Project }) {
  const items = useMemo(() => galleryOf(project), [project]);
  const hue = placeholderHue(project.slug);
  const tintFor = useCallback((i: number) => placeholderBg(hue + i * 23), [hue]);
  const [viewer, setViewer] = useState<number | null>(null);
  const [bg, setBg] = useState<{ asset: MediaAsset; tint: string }>({
    asset: coverOf(project),
    tint: placeholderBg(hue),
  });

  // Backdrop follows the centred item; real photos swap only once loaded (no flash).
  const onCentre = useCallback(
    (i: number) => {
      const asset = items[i];
      const tint = tintFor(i);
      const src = stillOf(asset);
      if (!src) return setBg({ asset, tint });
      // Preload the same responsive version the backdrop <img> will pick.
      const img = new Image();
      img.onload = () => setBg({ asset, tint });
      const set = stillSetOf(asset);
      if (set) {
        img.sizes = "100vw";
        img.srcset = set;
      }
      img.src = src;
    },
    [items, tintFor],
  );

  useEffect(() => setViewer(null), [project.slug]);

  const meta = [project.destination, project.year].filter(Boolean).join(" · ");
  const featured = project.featuredVideo;
  const action = featured
    ? aspectOf(featured) < 1
      ? "Play reel"
      : "Play film"
    : items.some((a) => a.type === "image")
      ? "View photos"
      : "Open gallery";
  const description =
    project.description ?? (project.placeholder ? "Placeholder project. Reels, photos and details to be added." : "");
  const bgSrc = stillOf(bg.asset);

  return (
    <>
      <div className={styles.backdrop} aria-hidden="true">
        <div className={styles.bgLayer} style={{ background: bgSrc ? "#000" : bg.tint }}>
          {bgSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={bgSrc} srcSet={stillSetOf(bg.asset)} sizes="100vw" alt="" decoding="async" />
          ) : null}
        </div>
      </div>
      <div className={styles.shade} aria-hidden="true" />

      <div className={`${styles.meta} ${styles.enter}`} style={{ animationDelay: "0.7s" }}>
        <p>{project.category}</p>
        {meta ? <p>{meta}</p> : null}
      </div>

      <div className={styles.strip}>
        <ProjectGallery
          slug={project.slug}
          items={items}
          tintFor={tintFor}
          onCentre={onCentre}
          onOpen={setViewer}
          paused={viewer !== null}
          label={`${project.title} gallery`}
        />
      </div>

      <div className={styles.info}>
        {description ? (
          <div className={`${styles.about} ${styles.enter}`} style={{ animationDelay: "0.85s" }}>
            <p className={styles.muted}>Overview</p>
            <p className={project.description ? undefined : styles.muted}>{description}</p>
          </div>
        ) : (
          <span />
        )}
        <button
          type="button"
          className={`${styles.action} ${styles.enter}`}
          style={{ animationDelay: "0.95s" }}
          onClick={() => setViewer(0)}
        >
          <LetterSwap text={action} />
        </button>
      </div>

      <MediaViewer
        items={items}
        index={viewer}
        title={project.title}
        tintFor={tintFor}
        onIndex={setViewer}
        onClose={() => setViewer(null)}
      />
    </>
  );
}
