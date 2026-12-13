"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./Media.module.css";

/**
 * One component for every photo, reel and placeholder on the site.
 *
 * - type "image": lazy-loaded <img>, cropped to fill the box.
 * - type "video": muted, looping, inline (so phones play it in the page, not full screen).
 *   Nothing is downloaded until it scrolls near the screen; it pauses when it leaves.
 *   The poster shows until the first frame is ready.
 * - empty src: a neutral placeholder box at the same size, so layouts don't shift
 *   when real media is dropped in later.
 *
 * Box shape comes from `aspect` (width ÷ height), or from the parent if `fill` is set.
 */
export type MediaProps = {
  type?: "image" | "video";
  src?: string;
  /** Responsive versions of a photo ("url 640w, …"), with `sizes` saying how wide it shows. */
  srcSet?: string;
  sizes?: string;
  poster?: string;
  alt: string;
  aspect?: number;
  /** Stretch to the parent's box instead of using `aspect`. */
  fill?: boolean;
  /** Load straight away (above-the-fold media). */
  priority?: boolean;
  /** Autoplay videos when in view (muted). Default true. */
  autoPlay?: boolean;
  className?: string;
  /** Short label drawn on placeholders. */
  placeholderLabel?: string;
};

export function Media({
  type = "image",
  src,
  srcSet,
  sizes,
  poster,
  alt,
  aspect,
  fill,
  priority,
  autoPlay = true,
  className,
  placeholderLabel,
}: MediaProps) {
  const boxStyle = fill ? undefined : { aspectRatio: String(aspect ?? 1) };
  const cls = [styles.box, fill ? styles.fill : "", className ?? ""].join(" ");

  if (!src) {
    return (
      // Empty alt = decorative: hidden from screen readers rather than an unnamed image.
      <div
        className={`${cls} ${styles.placeholder}`}
        style={boxStyle}
        {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true })}
      >
        {placeholderLabel ? <span className={styles.label}>{placeholderLabel}</span> : null}
      </div>
    );
  }

  if (type === "video") {
    return (
      <div className={cls} style={boxStyle}>
        <LazyVideo src={src} poster={poster} alt={alt} priority={priority} autoPlay={autoPlay} />
      </div>
    );
  }

  return (
    <div className={cls} style={boxStyle}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className={styles.media}
        src={src}
        srcSet={srcSet}
        sizes={srcSet ? (sizes ?? "100vw") : undefined}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        fetchPriority={priority ? "high" : "auto"}
      />
    </div>
  );
}

function LazyVideo({
  src,
  poster,
  alt,
  priority,
  autoPlay,
}: {
  src: string;
  poster?: string;
  alt: string;
  priority?: boolean;
  autoPlay: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(!!priority);

  useEffect(() => {
    const v = ref.current;
    if (!v || typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          if (autoPlay) v.play().catch(() => {});
        } else {
          v.pause();
        }
      },
      { rootMargin: "200px 0px" },
    );
    io.observe(v);
    return () => io.disconnect();
  }, [autoPlay]);

  return (
    <video
      ref={ref}
      className={styles.media}
      src={near ? src : undefined}
      poster={poster || undefined}
      aria-label={alt}
      muted
      loop
      playsInline
      preload={near ? "metadata" : "none"}
      autoPlay={autoPlay && near}
    />
  );
}
