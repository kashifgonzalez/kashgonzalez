"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { aspectOf, type MediaAsset } from "@/content/portfolio";
import { VideoPlayer } from "@/components/media/VideoPlayer";
import { LetterSwap } from "@/components/LetterSwap";
import styles from "./MediaViewer.module.css";

/**
 * Full-screen viewer for a project's photos and reels. Opens from the gallery strip.
 * Shows each item at its true shape (nothing cropped), videos with sound and controls.
 *
 * Keyboard: ← → previous/next, Esc closes, Tab stays inside the viewer.
 * Touch: swipe left/right to move between items.
 */
export function MediaViewer({
  items,
  index,
  title,
  tintFor,
  onIndex,
  onClose,
}: {
  items: MediaAsset[];
  index: number | null;
  title: string;
  tintFor: (i: number) => string;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const open = index !== null;
  const rootRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const [vp, setVp] = useState({ w: 1200, h: 800 });
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null);
  const n = items.length;

  useLayoutEffect(() => {
    if (!open) return;
    const read = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, [open]);

  // Focus in on open, back to where it was on close.
  useEffect(() => {
    if (!open) return;
    returnTo.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    return () => returnTo.current?.focus?.({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "Escape" && !document.fullscreenElement) {
        e.preventDefault();
        onClose();
      } else if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && t.tagName !== "INPUT" && n > 1) {
        e.preventDefault();
        onIndex((index! + (e.key === "ArrowRight" ? 1 : -1) + n) % n);
      } else if (e.key === "Tab") {
        const f = Array.from(
          rootRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled),input:not(:disabled),video,[tabindex]") ?? [],
        ).filter((el) => el.tabIndex >= 0);
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, index, n, onClose, onIndex]);

  if (!open || typeof document === "undefined") return null;
  const item = items[index];
  if (!item) return null;

  // Fit the item inside the screen, leaving the top and bottom text rows clear.
  const isVideo = item.type === "video";
  const edge = 20;
  const rows = 56;
  const barH = isVideo ? 26 : 0;
  const availW = vp.w - edge * 2;
  const availH = vp.h - rows * 2 - barH;
  const a = aspectOf(item);
  let w = availW;
  let h = w / a;
  if (h > availH) {
    h = availH;
    w = h * a;
  }

  const go = (d: number) => onIndex((index + d + n) % n);

  return createPortal(
    <div
      ref={rootRef}
      className={styles.viewer}
      role="dialog"
      aria-modal="true"
      aria-label={`${title}: ${isVideo ? "video" : "photo"} ${index + 1} of ${n}`}
      onPointerDown={(e) => {
        if (e.pointerType === "mouse") return;
        swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
      }}
      onPointerUp={(e) => {
        const s = swipe.current;
        swipe.current = null;
        if (!s || s.id !== e.pointerId || n < 2) return;
        const dx = e.clientX - s.x;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - s.y) * 1.5) go(dx < 0 ? 1 : -1);
      }}
    >
      <div className={styles.top}>
        <p className={styles.count}>
          <span>{String(index + 1).padStart(2, "0")}</span>
          <span className={styles.muted}> / {String(n).padStart(2, "0")}</span>
          <span className={styles.muted}> — {title}</span>
        </p>
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Close viewer">
          <LetterSwap text="Close" />
        </button>
      </div>

      <div className={styles.stage}>
        <div key={index} className={styles.item} style={{ width: w, height: h + barH }}>
          {isVideo ? (
            <VideoPlayer asset={item} placeholderBackground={tintFor(index)} autoPlay />
          ) : item.src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className={styles.photo} src={item.src} srcSet={item.srcSet} sizes="100vw" alt={item.alt} decoding="async" />
          ) : (
            <div className={styles.placeholder} style={{ background: tintFor(index) }} role="img" aria-label={item.alt}>
              <span>{item.label ?? "Placeholder"}</span>
            </div>
          )}
        </div>
      </div>

      {n > 1 ? (
        <div className={styles.bottom}>
          <button type="button" onClick={() => go(-1)} aria-label="Previous item">
            <LetterSwap text="Prev" />
          </button>
          <button type="button" onClick={() => go(1)} aria-label="Next item">
            <LetterSwap text="Next" />
          </button>
        </div>
      ) : null}
    </div>,
    document.body,
  );
}
