"use client";

import { useEffect, useRef } from "react";
import { aspectOf, loopOf, stillAt, stillOf, stillSetOf, type MediaAsset } from "@/content/portfolio";
import { claimHandoff, finishHandoff, releaseHandoff, type Handoff } from "./handoff";
import {
  OPEN,
  bezier,
  canAutoplayPreview,
  clamp,
  easeInOutCubic,
  easeInOutQuart,
  easeOutCubic,
  prefersReducedMotion,
  wrap,
} from "./motion";
import styles from "./ProjectGallery.module.css";

/**
 * The project page's horizontal strip (the template's "Project Gallery"):
 * photos and reels sit edge to edge at one height, each at its own true shape, and the
 * strip glides with wheel, trackpad, drag or swipe, with momentum. It loops whenever there are
 * two or more items (like the template). The item in the centre drives the page backdrop.
 *
 * Opening: if the visitor came from the Work list or the homepage, the picture they clicked
 * flies into place first, then the rest of the strip slides out from the centre.
 *
 * Only the centred reel plays (muted) once the strip settles; every other video stays a still.
 * Click or Enter opens the full-screen viewer with sound and controls.
 */

const POOL = 32;
const WHEEL = 1;
const DRAG = 1;
const GAP = 0; // template: photos butt together

type Props = {
  slug: string;
  items: MediaAsset[];
  tintFor: (i: number) => string;
  /** The centred item changed (after the strip settles). */
  onCentre: (i: number) => void;
  onOpen: (i: number) => void;
  /** Stop listening to wheel and keys (e.g. while the viewer is open). */
  paused: boolean;
  label: string;
};

export function ProjectGallery({ slug, items, tintFor, onCentre, onOpen, paused, label }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const liveRef = useRef<HTMLParagraphElement>(null);
  const cb = useRef({ onCentre, onOpen, tintFor, paused });
  cb.current = { onCentre, onOpen, tintFor, paused };

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !items.length) return;
    const n = items.length;
    const reduced = prefersReducedMotion();

    const S = {
      off: 0,
      tgt: 0,
      vel: 0,
      dragging: false,
      moved: false,
      downX: 0,
      downY: 0,
      downT: 0,
      ptype: "mouse",
      startTgt: 0,
      samples: [] as { t: number; p: number }[],
      // geometry
      W: 1,
      h: 1,
      widths: [] as number[],
      cum: [] as number[],
      L: 1,
      base: 0,
      loop: false,
      maxOff: 0,
      // reveal
      flip: null as null | { hand: Handoff; start: number; to: { x: number; y: number; w: number; h: number } },
      mode: "none" as "none" | "flip" | "cover",
      revealStart: 0,
      revealing: true,
      centreShown: true,
      // centre tracking
      centreT: 0,
      shownCentre: -1,
      centreSince: 0,
      settledSince: 0,
      preview: null as null | { t: number; el: HTMLVideoElement },
      announced: -1,
      announceTimer: 0 as number | ReturnType<typeof setTimeout>,
    };

    // --- geometry ------------------------------------------------------------------------
    const measure = () => {
      S.W = root.clientWidth || 1;
      S.h = root.clientHeight || 1;
      S.widths = items.map((a) => S.h * aspectOf(a));
      S.cum = [];
      let acc = 0;
      for (let i = 0; i < n; i++) {
        S.cum.push(acc);
        acc += S.widths[i] + GAP;
      }
      S.L = Math.max(1, acc);
      S.base = S.W / 2 - S.widths[0] / 2;
      S.loop = n >= 2; // template: the strip always runs on endlessly
      S.maxOff = S.cum[n - 1] + S.widths[n - 1] / 2 - S.widths[0] / 2;
    };
    measure();
    const ro = new ResizeObserver(() => {
      const prev = centreOf(S.centreT);
      measure();
      const shift = centreOf(S.centreT) - prev;
      S.off += shift;
      S.tgt += shift;
    });
    ro.observe(root);

    /** Offset that puts global item t in the centre. */
    function centreOf(t: number) {
      const i = wrap(t, n);
      const k = Math.floor(t / n);
      return k * S.L + S.cum[i] + S.widths[i] / 2 - S.widths[0] / 2;
    }
    /** Global index of the item under the centre line for an offset. */
    function centreAt(off: number) {
      const c = off + S.widths[0] / 2;
      const k = S.loop ? Math.floor(c / S.L) : 0;
      const r = c - k * S.L;
      let i = 0;
      for (let j = 0; j < n; j++) if (r >= S.cum[j]) i = j;
      return S.loop ? k * n + i : clamp(i, 0, n - 1);
    }
    const clampTgt = () => {
      if (!S.loop) S.tgt = clamp(S.tgt, 0, S.maxOff);
    };

    // --- open transition -----------------------------------------------------------------
    const hand = claimHandoff(slug);
    if (hand) {
      S.mode = hand.mode;
      S.centreShown = hand.mode === "cover";
      const r = root.getBoundingClientRect();
      S.flip = {
        hand,
        start: 0,
        to:
          hand.mode === "cover"
            ? { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight }
            : { x: r.left + S.base, y: r.top, w: S.widths[0], h: S.h },
      };
      if (reduced) {
        finishHandoff(hand, 0.2);
        S.flip = null;
        S.centreShown = true;
      }
    }

    // --- slots -----------------------------------------------------------------------------
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    const fill = (slot: HTMLDivElement, i: number) => {
      const a = items[i];
      const still = stillOf(a);
      const set = stillSetOf(a);
      slot.style.background = still ? "#111" : cb.current.tintFor(i);
      let html = still
        ? `<img class="${styles.img}" src="${esc(still)}"${set ? ` srcset="${esc(set)}" sizes="(max-width: 809px) 80vw, 50vw"` : ""} alt="" draggable="false" decoding="async">`
        : `<span class="${styles.phLabel}">${esc(a.label || "Placeholder")}</span>`;
      if (a.type === "video")
        html += `<span class="${styles.play}"><svg width="7" height="8" viewBox="0 0 7 8" aria-hidden="true"><path d="M0 0L7 4L0 8Z" fill="currentColor"/></svg>Play</span>`;
      slot.firstElementChild!.innerHTML = html;
    };

    const dropPreview = () => {
      if (!S.preview) return;
      S.preview.el.pause();
      S.preview.el.removeAttribute("src");
      S.preview.el.load();
      S.preview.el.remove();
      S.preview = null;
    };

    // --- input ---------------------------------------------------------------------------
    const active = () => !cb.current.paused && !S.flip;

    const onWheel = (e: WheelEvent) => {
      if (cb.current.paused) return;
      e.preventDefault();
      if (S.flip) return;
      let d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (e.deltaMode === 1) d *= 16;
      else if (e.deltaMode === 2) d *= S.W;
      S.tgt += d * WHEEL;
      S.vel = 0;
      clampTgt();
    };

    const onDown = (e: PointerEvent) => {
      if (!active() || (e.pointerType === "mouse" && e.button !== 0)) return;
      S.dragging = true;
      S.moved = false;
      S.ptype = e.pointerType;
      S.downX = e.clientX;
      S.downY = e.clientY;
      S.downT = performance.now();
      S.startTgt = S.tgt;
      S.samples = [{ t: S.downT, p: S.tgt }];
      S.vel = 0;
      try {
        root.setPointerCapture(e.pointerId);
      } catch {}
    };
    const onMove = (e: PointerEvent) => {
      if (!S.dragging) return;
      const dx = e.clientX - S.downX;
      const limit = S.ptype === "mouse" ? 6 : 14;
      if (!S.moved && Math.abs(dx) + Math.abs(e.clientY - S.downY) > limit) {
        S.moved = true;
        root.style.cursor = "grabbing";
      }
      if (!S.moved) return;
      S.tgt = S.startTgt - dx * DRAG;
      if (!S.loop) {
        // a little resistance past the ends
        if (S.tgt < 0) S.tgt *= 0.35;
        else if (S.tgt > S.maxOff) S.tgt = S.maxOff + (S.tgt - S.maxOff) * 0.35;
      }
      S.off = S.tgt;
      const t = performance.now();
      S.samples.push({ t, p: S.tgt });
      while (S.samples.length > 2 && t - S.samples[0].t > 110) S.samples.shift();
    };
    const onUp = (e: PointerEvent) => {
      if (!S.dragging) return;
      S.dragging = false;
      root.style.cursor = "";
      try {
        root.releasePointerCapture(e.pointerId);
      } catch {}
      const now = performance.now();
      if (!S.moved && now - S.downT < (S.ptype === "mouse" ? 450 : 800)) {
        const hit = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>("[data-t]");
        if (hit && root.contains(hit)) cb.current.onOpen(wrap(Number(hit.dataset.t), n));
        return;
      }
      let v = 0;
      if (S.samples.length > 1) {
        const a = S.samples[0];
        const b = S.samples[S.samples.length - 1];
        const dt = (b.t - a.t) / 1000;
        if (dt > 0) v = (b.p - a.p) / dt;
      }
      S.vel = clamp(v, -5000, 5000);
      clampTgt();
    };

    const step = (d: number) => {
      const from = centreAt(S.tgt);
      const t = S.loop ? from + d : clamp(from + d, 0, n - 1);
      S.tgt = centreOf(t);
      S.vel = 0;
    };
    const onKey = (e: KeyboardEvent) => {
      if (!active()) return;
      const t = e.target as HTMLElement;
      const onRoot = t === root || t === document.body;
      if (!onRoot) return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === "PageDown") step(1);
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp" || e.key === "PageUp") step(-1);
      else if (e.key === "Home") S.tgt = centreOf(S.loop ? centreAt(S.tgt) - wrap(centreAt(S.tgt), n) : 0);
      else if (e.key === "End") S.tgt = centreOf(S.loop ? centreAt(S.tgt) - wrap(centreAt(S.tgt), n) + n - 1 : n - 1);
      else if ((e.key === "Enter" || e.key === " ") && t === root) cb.current.onOpen(wrap(centreAt(S.off), n));
      else return;
      e.preventDefault();
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onUp);

    // --- frame loop ------------------------------------------------------------------------
    let raf = 0;
    let last = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;

      if (!S.dragging) {
        if (Math.abs(S.vel) > 1) {
          S.tgt += S.vel * dt;
          S.vel *= Math.exp(-dt * 3.2);
          if (!S.loop && (S.tgt < 0 || S.tgt > S.maxOff)) {
            S.vel = 0;
            clampTgt();
          }
        } else S.vel = 0;
        S.off += (S.tgt - S.off) * (1 - Math.exp(-dt * 11));
      }

      // Fly the clicked picture into place.
      const f = S.flip;
      if (f) {
        const cover = f.hand.mode === "cover";
        f.start ||= now + 30;
        const dur = (cover ? OPEN.cover : OPEN.flip) * 1000;
        const p = clamp((now - f.start) / dur, 0, 1);
        const u = cover ? easeInOutCubic(p) : easeInOutQuart(p);
        const a = f.hand.from;
        const b = f.to;
        const st = f.hand.el.style;
        st.left = `${a.x + (b.x - a.x) * u}px`;
        st.top = `${a.y + (b.y - a.y) * u}px`;
        st.width = `${a.w + (b.w - a.w) * u}px`;
        st.height = `${a.h + (b.h - a.h) * u}px`;
        if (cover && f.hand.shade) f.hand.shade.style.opacity = String(OPEN.coverShade * easeOutCubic(p));
        if (p >= 1) {
          S.flip = null;
          S.centreShown = true;
          S.revealStart = now + (cover ? 60 : 0);
          finishHandoff(f.hand, cover ? 0.6 : 0.18);
        }
      }
      if (S.revealing && !S.flip && !S.revealStart) S.revealStart = now + 120;

      // Lay out the visible slots.
      let used = 0;
      const W = S.W;
      const h = S.h;
      const p = S.revealStart ? (now - S.revealStart) / 1000 : -1;
      let allDone = true;
      const centre = centreAt(S.off);
      const range: number[] = [];
      if (S.loop) {
        const c0 = Math.floor((S.off - S.base - W) / S.L) - 1;
        const c1 = Math.ceil((S.off + W) / S.L) + 1;
        for (let c = c0; c <= c1; c++) for (let i = 0; i < n; i++) range.push(c * n + i);
      } else for (let i = 0; i < n; i++) range.push(i);

      for (const t of range) {
        if (used >= POOL) break;
        const i = wrap(t, n);
        const w = S.widths[i];
        let x = S.base + Math.floor(t / n) * S.L + S.cum[i] - S.off;
        if (x + w < -2 || x > W + 2) {
          // During the slide-out reveal items start at the centre, so keep near ones.
          if (!(S.revealing && Math.abs(t) < 6)) continue;
        }
        const slot = slotRefs.current[used++];
        if (!slot) continue;
        if (slot.dataset.i !== String(i)) {
          if (S.preview && slot.contains(S.preview.el)) dropPreview();
          slot.dataset.i = String(i);
          fill(slot, i);
        }
        if (slot.dataset.t !== String(t)) {
          if (S.preview && slot.contains(S.preview.el)) dropPreview();
          slot.dataset.t = String(t);
        }

        let opacity = 1;
        let y = 0;
        let z = "";
        if (reduced) opacity = 1;
        else if (t === 0 && !S.centreShown) opacity = 0;
        else if (S.revealing) {
          if (t === 0 && S.mode === "flip") {
            z = "100";
          } else if (p < 0) {
            opacity = 0;
            allDone = false;
          } else if (S.mode === "cover") {
            const e = clamp((p - clamp((x + w / 2) / W, 0, 1) * OPEN.stagger * 5) / OPEN.reveal, 0, 1);
            if (e < 1) allDone = false;
            const k = easeOutCubic(e);
            opacity = clamp(k * 1.6, 0, 1);
            y = (1 - k) * h * 0.75;
          } else {
            const q = p - Math.abs(t) * OPEN.stagger;
            if (q < OPEN.slide) allDone = false;
            z = String(100 - Math.abs(t));
            if (t !== 0) {
              const [x1, y1, x2, y2] = OPEN.slideEase;
              const k = bezier(x1, y1, x2, y2, clamp(q / OPEN.slide, 0, 1));
              const home = S.base - S.off;
              x = home + (x - home) * k;
            }
          }
        }
        slot.style.width = `${w}px`;
        slot.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
        const inner = slot.firstElementChild as HTMLElement;
        const counter = y ? `translate3d(0,${(-y * 0.45).toFixed(2)}px,0)` : "";
        if (inner.style.transform !== counter) inner.style.transform = counter;
        slot.style.opacity = String(opacity);
        slot.style.zIndex = z;
        slot.style.visibility = "visible";
        slot.dataset.centre = t === centre ? "1" : "";
      }
      for (let k = used; k < POOL; k++) {
        const s = slotRefs.current[k];
        if (s && s.style.visibility !== "hidden") {
          s.style.visibility = "hidden";
          delete s.dataset.t;
          delete s.dataset.centre;
        }
      }
      if (S.revealing && S.revealStart && allDone && p > 0) S.revealing = false;

      // Centre item: backdrop, announcement, muted preview of reels.
      if (centre !== S.centreT) {
        S.centreT = centre;
        S.centreSince = now;
        if (S.preview && S.preview.t !== centre) dropPreview();
      }
      const settled = !S.dragging && Math.abs(S.tgt - S.off) < 1 && Math.abs(S.vel) < 1;
      if (!settled) S.settledSince = 0;
      else if (!S.settledSince) S.settledSince = now;
      const ci = wrap(centre, n);
      if (!S.flip && ci !== S.shownCentre && now - S.centreSince > 120) {
        S.shownCentre = ci;
        cb.current.onCentre(ci);
        clearTimeout(S.announceTimer);
        S.announceTimer = setTimeout(() => {
          if (liveRef.current && S.announced !== ci) {
            S.announced = ci;
            const a = items[ci];
            liveRef.current.textContent = `${a.type === "video" ? "Video" : "Photo"} ${ci + 1} of ${n}: ${a.alt}`;
          }
        }, 500);
      }
      const a = items[ci];
      if (
        !S.preview &&
        !S.revealing &&
        !cb.current.paused &&
        loopOf(a) &&
        S.settledSince &&
        now - S.settledSince > 350 &&
        canAutoplayPreview()
      ) {
        // The visible slot showing the centre item (pooled slots can keep stale data while hidden).
        const slot = slotRefs.current.find(
          (s) => s?.dataset.t === String(centre) && s.dataset.centre === "1" && s.style.visibility === "visible",
        );
        if (slot) {
          const v = document.createElement("video");
          v.className = styles.preview;
          v.muted = true;
          v.loop = true;
          v.playsInline = true;
          v.setAttribute("playsinline", "");
          v.preload = "auto";
          v.src = loopOf(a);
          const poster = stillAt(a, 1080);
          if (poster) v.poster = poster;
          v.setAttribute("aria-hidden", "true");
          slot.firstElementChild!.appendChild(v);
          v.play().catch(() => {});
          S.preview = { t: centre, el: v };
        }
      }
      if (S.preview && cb.current.paused) dropPreview();
      // If its slot was recycled for another item, drop it so a fresh one starts in the right place.
      const host = S.preview?.el.closest<HTMLElement>('[data-centre="1"]');
      if (S.preview && (!host || host.style.visibility !== "visible")) dropPreview();
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      clearTimeout(S.announceTimer);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
      dropPreview();
      if (S.flip) releaseHandoff(S.flip.hand);
      slotRefs.current.forEach((s) => {
        if (s) {
          delete s.dataset.i;
          delete s.dataset.t;
        }
      });
    };
  }, [slug, items]);

  return (
    <div
      ref={rootRef}
      className={styles.strip}
      tabIndex={0}
      role="region"
      aria-roledescription="gallery"
      aria-label={`${label}. ${items.length} items. Use the arrow keys to browse and Enter to open.`}
    >
      {Array.from({ length: POOL }, (_, k) => (
        <div key={k} ref={(el) => void (slotRefs.current[k] = el)} className={styles.slot} aria-hidden="true">
          <div className={styles.inner} />
        </div>
      ))}
      <p ref={liveRef} className="sr-only" aria-live="polite" />
    </div>
  );
}
