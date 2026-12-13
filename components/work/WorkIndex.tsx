"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  placeholderHue,
  projectHref,
  projects as allProjects,
  coverOf,
  loopOf,
  stillAt,
  usedCategories,
  type Category,
  type Project,
} from "@/content/portfolio";
import { playLetterSwap } from "@/components/LetterSwap";
import { Rail, railHost } from "@/components/Rail";
import { playTick, unlockAudioSoon } from "@/components/ProjectStack/tick";
import { launchHandoff } from "./handoff";
import { canAutoplayPreview, clamp, placeholderBg, prefersReducedMotion, wrap } from "./motion";
import { workConfig as CFG } from "./config";
import styles from "./WorkIndex.module.css";

/**
 * Selected Work — the template's Work index, fed by the shared portfolio data:
 * an endless list of projects that rolls through a focus line (wheel, trackpad, drag,
 * swipe or arrow keys), a large preview of the focused project, its short description,
 * and category filters (only when there's enough work to need them).
 * Clicking a row rolls to it and opens it; the preview then flies into the project page.
 */

type Row = { p: Project; n: number };

const POOL = 48;

export function WorkIndex({ intro }: { intro: string }) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLDivElement>(null);
  const layerRefs = useRef<(HTMLDivElement | null)[]>([null, null]);
  const descRefs = useRef<(HTMLParagraphElement | null)[]>([null, null]);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const liveRef = useRef<HTMLParagraphElement>(null);

  const cats = useMemo(() => usedCategories(allProjects), []);
  const showFilters = cats.length >= 2 && allProjects.length >= CFG.filters.minProjects;
  const [filter, setFilter] = useState<Category | "">("");
  const rows = useMemo<Row[]>(() => {
    const all = allProjects.map((p, i) => ({ p, n: i + 1 }));
    return filter ? all.filter((r) => r.p.category === filter) : all;
  }, [filter]);
  const showMeta = allProjects.some((p) => p.destination || p.year);

  const live = useRef({ rows, intro, showMeta, router });
  live.current = { rows, intro, showMeta, router };
  const resetRef = useRef<() => void>(() => {});

  useEffect(() => {
    resetRef.current();
  }, [rows]);

  useEffect(() => {
    allProjects.forEach((p) => router.prefetch(projectHref(p)));
  }, [router]);

  useEffect(() => {
    const root = rootRef.current;
    const list = listRef.current;
    const box = imgRef.current;
    if (!root || !list || !box) return;
    const reduced = prefersReducedMotion();

    const S = {
      pos: 0,
      target: 0,
      vel: 0,
      lastIdx: 0,
      lastTick: 0,
      lastNotch: 0,
      hoverK: null as number | null,
      pendingOpen: null as number | null,
      opening: false,
      frontImg: 0,
      frontDesc: 0,
      shownKey: "",
      shownDesc: "",
      appear: reduced ? 1 : 0,
      dragging: false,
      moved: false,
      ptype: "mouse",
      downT: 0,
      downX: 0,
      downY: 0,
      dragStart: 0,
      downK: null as number | null,
      downImg: false,
      samples: [] as { t: number; p: number }[],
      snapTimer: 0 as number | ReturnType<typeof setTimeout>,
      announceTimer: 0 as number | ReturnType<typeof setTimeout>,
      settledSince: 0,
      preview: null as null | { key: string; el: HTMLVideoElement },
      L: null as null | {
        W: number;
        H: number;
        wide: boolean;
        rowH: number;
        listTop: number;
        listBottom: number;
        focus: number;
        cols: number[];
        titleMax: number;
      },
    };

    resetRef.current = () => {
      S.pos = 0;
      S.target = 0;
      S.vel = 0;
      S.lastIdx = 0;
      S.shownKey = "";
      S.pendingOpen = null;
    };

    // --- layout (template proportions) -----------------------------------------------------
    const measure = () => {
      const W = root.clientWidth || 1200;
      const H = root.clientHeight || 800;
      const pad = CFG.pad;
      const wide = W >= CFG.breakpoint;
      // Below the wide layout the page header sits above the list, so start under it.
      const top0 = wide ? 0 : W < 810 ? CFG.phoneTop : CFG.tabletTop;
      const tabs = tabsRef.current;
      const rc = CFG.rightColumn * (W - 2 * pad);
      const descX = W - pad - rc;
      let tabsX = pad;
      let tabsY = top0;
      if (wide) {
        tabsX = W >= 1200 ? CFG.tabsX : CFG.titleX;
        tabsY = W >= 1200 ? CFG.tabsY : CFG.tabsY + 28;
      }
      let tabsH = 0;
      if (tabs) {
        const maxW = wide ? descX - 24 - tabsX : W - 2 * pad;
        tabs.style.left = `${tabsX}px`;
        tabs.style.top = `${tabsY}px`;
        tabs.style.maxWidth = `${Math.max(80, maxW)}px`;
        tabsH = tabs.offsetHeight || 16;
      }

      let imgX: number, imgY: number, imgW: number, imgH: number;
      let listTop: number, listBottom: number, focus: number, cols: number[];
      if (wide) {
        imgW = CFG.image.width * W;
        imgH = imgW / CFG.image.aspect;
        if (imgH > H * 0.55) {
          imgH = H * 0.55;
          imgW = imgH * CFG.image.aspect;
        }
        const imgBottom = H - CFG.image.bottom * H;
        imgX = W - pad - imgW;
        imgY = imgBottom - imgH;
        listTop = Math.max(CFG.list.top * H, tabsY + tabsH + 24);
        listBottom = H - Math.max(CFG.list.bottom * H, 56);
        focus = clamp(CFG.list.focus * H, listTop + 40, listBottom - 40);
        cols = [pad, CFG.columns.name * W, CFG.columns.meta * W, CFG.columns.category * W];
        list.style.width = `${Math.max(cols[3] + 160, imgX - 24)}px`;
      } else {
        const small = W < 600;
        imgW = small ? Math.round((W - 2 * pad) * 0.46) : W - 2 * pad;
        imgH = small ? imgW / CFG.image.aspect : Math.min(imgW / CFG.image.aspect, H * 0.36);
        imgX = pad;
        imgY = tabsY + (tabs ? tabsH + 18 : 0);
        listTop = imgY + imgH + 12;
        listBottom = H - (small ? 80 : 56);
        focus = (listTop + listBottom) / 2;
        cols = [pad, pad + Math.min(0.2 * W, 90), -1, W - pad];
        list.style.width = `${W}px`;
      }
      if (!live.current.showMeta && wide) cols[3] = cols[2];
      const titleMax = wide ? (live.current.showMeta ? cols[2] : cols[3]) - cols[1] - 16 : W - cols[1] - pad - 130;
      S.L = {
        W,
        H,
        wide,
        rowH: CFG.list.rowHeight || clamp(H * 0.038, 24, 44),
        listTop,
        listBottom,
        focus,
        cols,
        titleMax,
      };

      box.style.left = `${imgX}px`;
      box.style.top = `${imgY}px`;
      box.style.width = `${imgW}px`;
      box.style.height = `${imgH}px`;
      descRefs.current.forEach((d) => {
        if (!d) return;
        d.style.left = `${descX}px`;
        d.style.top = `${CFG.descY}px`;
        d.style.width = `${Math.min(rc, 380)}px`;
        d.style.display = wide ? "block" : "none";
      });
      list.style.top = `${listTop}px`;
      list.style.height = `${Math.max(0, listBottom - listTop)}px`;
      const f = CFG.list.fade;
      const mask = `linear-gradient(to bottom, transparent 0%, #000 ${f}%, #000 ${100 - f}%, transparent 100%)`;
      list.style.maskImage = mask;
      list.style.webkitMaskImage = mask;
      rowRefs.current.forEach((r) => {
        if (!r) return;
        r.style.height = `${S.L!.rowH}px`;
        const c = r.children as HTMLCollectionOf<HTMLElement>;
        for (let k = 0; k < 4; k++) {
          const el = c[k];
          if (!el) continue;
          if (k === 3 && !wide) {
            el.style.left = "auto";
            el.style.right = `${pad}px`;
          } else {
            el.style.left = `${cols[k]}px`;
            el.style.right = "auto";
          }
          if (k === 1) el.style.maxWidth = `${Math.max(60, titleMax)}px`;
          if (k === 2) el.style.display = wide && live.current.showMeta ? "block" : "none";
        }
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    window.addEventListener("resize", measure);

    // --- sound ------------------------------------------------------------------------------
    const unlock = () => {
      if (CFG.sound.enabled) unlockAudioSoon(CFG.sound.reverb);
    };
    const tick = () => {
      if (!CFG.sound.enabled) return;
      const now = performance.now();
      if (now - S.lastTick < 38) return;
      S.lastTick = now;
      playTick(CFG.sound.volume, CFG.sound.reverb, "knock");
    };

    // --- opening a project -------------------------------------------------------------------
    const open = (r: Row | undefined) => {
      if (!r || S.opening) return;
      S.opening = true;
      const rect = box.getBoundingClientRect();
      const src = stillAt(coverOf(r.p), 2400);
      if (!reduced)
        launchHandoff({
          mode: "flip",
          slug: r.p.slug,
          rect: { x: rect.left, y: rect.top, w: rect.width, h: rect.height },
          src,
          background: src ? "#000" : placeholderBg(placeholderHue(r.p.slug)),
        });
      root.style.transition = "opacity .3s ease";
      root.style.opacity = "0";
      live.current.router.push(projectHref(r.p));
    };
    const current = () => {
      const R = live.current.rows;
      return R.length ? R[wrap(Math.round(S.pos), R.length)] : undefined;
    };

    // --- input -------------------------------------------------------------------------------
    const can = () => !S.opening;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      unlock();
      if (!can()) return;
      let d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (e.deltaMode === 1) d *= 16;
      else if (e.deltaMode === 2) d *= S.L?.H ?? 800;
      const now = performance.now();
      if (Math.abs(d) >= 60) {
        if (now - S.lastNotch > 70) {
          S.target = Math.round(S.target) + (d > 0 ? 1 : -1);
          S.lastNotch = now;
        }
      } else S.target += (d / ((S.L?.rowH ?? 30) * 2.2)) * CFG.scroll.wheel;
      S.target = clamp(S.target, S.pos - 6, S.pos + 6);
      S.pendingOpen = null;
      clearTimeout(S.snapTimer);
      S.snapTimer = setTimeout(() => (S.target = Math.round(S.target)), 130);
    };

    const rowAt = (e: Event) => {
      const el = (e.target as HTMLElement | null)?.closest?.("[data-k]");
      if (!el || !list.contains(el)) return null;
      const k = Number(el.getAttribute("data-k"));
      return isFinite(k) ? k : null;
    };

    const onDown = (e: PointerEvent) => {
      unlock();
      if (!can() || (e.pointerType === "mouse" && e.button !== 0)) return;
      const t = e.target as HTMLElement;
      if (t.closest("[data-tab]")) return;
      S.dragging = true;
      S.moved = false;
      S.ptype = e.pointerType;
      S.downT = performance.now();
      S.downX = e.clientX;
      S.downY = e.clientY;
      S.dragStart = S.pos;
      S.samples = [{ t: S.downT, p: S.pos }];
      S.vel = 0;
      S.pendingOpen = null;
      S.downK = rowAt(e);
      S.downImg = !!t.closest("[data-img]");
      try {
        root.setPointerCapture(e.pointerId);
      } catch {}
    };
    const onMove = (e: PointerEvent) => {
      if (!S.dragging) {
        if (e.pointerType === "mouse") {
          const k = rowAt(e);
          S.hoverK = k;
          const overImg = !!(e.target as HTMLElement).closest?.("[data-img]");
          root.style.cursor = k !== null || overImg ? "pointer" : "";
        }
        return;
      }
      let dy = e.clientY - S.downY;
      const limit = S.ptype === "mouse" ? 6 : 14;
      if (!S.moved && Math.abs(dy) + Math.abs(e.clientX - S.downX) > limit) {
        S.moved = true;
        root.style.cursor = "grabbing";
        if (S.ptype !== "mouse") {
          S.downY = e.clientY;
          S.downX = e.clientX;
          S.dragStart = S.pos;
          S.samples = [{ t: performance.now(), p: S.pos }];
          dy = 0;
        }
      }
      if (!S.moved && S.ptype !== "mouse") return;
      S.pos = S.dragStart - (dy / (S.L?.rowH ?? 30)) * CFG.scroll.drag;
      S.target = S.pos;
      const now = performance.now();
      S.samples.push({ t: now, p: S.pos });
      while (S.samples.length > 2 && now - S.samples[0].t > 110) S.samples.shift();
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
        const R = live.current.rows;
        if (!R.length) return;
        const k = S.downImg ? Math.round(S.pos) : S.downK;
        if (k === null) {
          S.target = Math.round(S.pos);
          return;
        }
        if (k === Math.round(S.pos) && Math.abs(S.pos - k) < 0.2) open(R[wrap(k, R.length)]);
        else {
          S.target = k;
          S.pendingOpen = k;
        }
        return;
      }
      let v = 0;
      if (S.samples.length > 1) {
        const a = S.samples[0];
        const b = S.samples[S.samples.length - 1];
        const dt = (b.t - a.t) / 1000;
        if (dt > 0) v = (b.p - a.p) / dt;
      }
      S.vel = clamp(v, -18, 18);
      S.target = Math.round(S.pos + clamp(v * 0.22, -6, 6));
    };
    const onLeave = () => {
      S.hoverK = null;
    };
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (!can() || t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable) return;
      if (document.querySelector("[aria-modal='true']")) return;
      if (e.key === "ArrowDown" || e.key === "PageDown") S.target = Math.round(S.target) + 1;
      else if (e.key === "ArrowUp" || e.key === "PageUp") S.target = Math.round(S.target) - 1;
      else if (e.key === "Enter" && (t === root || t === document.body)) open(current());
      else return;
      e.preventDefault();
      unlock(); // a key press also lets the click sound play (as on the homepage)
    };

    root.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onUp);
    root.addEventListener("pointerleave", onLeave);

    // --- preview image + description ----------------------------------------------------------
    const dropPreview = () => {
      if (!S.preview) return;
      S.preview.el.pause();
      S.preview.el.removeAttribute("src");
      S.preview.el.load();
      S.preview.el.remove();
      S.preview = null;
    };
    const show = (r: Row | undefined, first: boolean) => {
      const key = r ? `${r.n}|${r.p.slug}` : "";
      if (key === S.shownKey) return;
      S.shownKey = key;
      dropPreview();
      const layers = layerRefs.current;
      const backI = 1 - S.frontImg;
      const front = layers[S.frontImg];
      const back = layers[backI];
      if (front && back && r) {
        const src = stillAt(coverOf(r.p), 1600);
        const img = back.querySelector("img")!;
        const label = back.querySelector("span")!;
        const reveal = () => {
          if (S.shownKey !== key) return;
          back.style.zIndex = "2";
          back.style.opacity = "1";
          front.style.zIndex = "1";
          front.style.opacity = "0";
        };
        back.style.opacity = "0";
        img.alt = "";
        if (src) {
          back.style.background = "#111";
          label.textContent = "";
          img.style.display = "block";
          if (img.getAttribute("src") === src && img.complete) reveal();
          else {
            img.onload = reveal;
            img.src = src;
          }
        } else {
          img.removeAttribute("src");
          img.style.display = "none";
          back.style.background = placeholderBg(placeholderHue(r.p.slug));
          label.textContent = r.p.placeholder ? `Placeholder · ${r.p.title}` : r.p.title;
          reveal();
        }
        S.frontImg = backI;
      }
      // Description (only crossfades when the text actually changes)
      const text = r?.p.description || live.current.intro;
      if (text !== S.shownDesc) {
        S.shownDesc = text;
        const ds = descRefs.current;
        const nextI = 1 - S.frontDesc;
        const cur = ds[S.frontDesc];
        const nxt = ds[nextI];
        if (cur && nxt) {
          nxt.textContent = text;
          nxt.style.transition = first ? "none" : "opacity .3s ease .08s";
          nxt.style.opacity = "1";
          cur.style.transition = first ? "none" : "opacity .2s ease";
          cur.style.opacity = "0";
          S.frontDesc = nextI;
        }
      }
      // Screen reader announcement
      clearTimeout(S.announceTimer);
      S.announceTimer = setTimeout(() => {
        if (liveRef.current && r) {
          const R = live.current.rows;
          liveRef.current.textContent = `${r.p.title}, ${r.p.category}. ${R.indexOf(r) + 1} of ${R.length}.`;
        }
      }, 400);
    };

    // --- frame loop ---------------------------------------------------------------------------
    const K = 120;
    const C = 2 * Math.sqrt(K) * 0.98;
    let raf = 0;
    let last = 0;
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      const L = S.L;
      if (!L) return;
      const R = live.current.rows;
      const n = R.length;

      if (!S.dragging) {
        const acc = (S.target - S.pos) * K - S.vel * C;
        S.vel += acc * dt;
        S.pos += S.vel * dt;
        if (Math.abs(S.target - S.pos) < 4e-4 && Math.abs(S.vel) < 0.002) {
          S.pos = S.target;
          S.vel = 0;
        }
      }
      const idx = Math.round(S.pos);
      if (idx !== S.lastIdx) {
        S.lastIdx = idx;
        tick();
      }
      if (S.pendingOpen !== null && Math.abs(S.pos - S.pendingOpen) < 0.03 && Math.abs(S.vel) < 0.6) {
        const k = S.pendingOpen;
        S.pendingOpen = null;
        if (n) open(R[wrap(k, n)]);
      }
      const cur = n ? R[wrap(idx, n)] : undefined;
      show(cur, S.shownKey === "");

      // Muted preview loop for a focused reel, once the list has settled.
      const settled = !S.dragging && Math.abs(S.target - S.pos) < 0.01 && Math.abs(S.vel) < 0.05;
      if (!settled) S.settledSince = 0;
      else if (!S.settledSince) S.settledSince = now;
      if (
        cur &&
        !S.preview &&
        !S.opening &&
        loopOf(coverOf(cur.p)) &&
        S.settledSince &&
        now - S.settledSince > 400 &&
        canAutoplayPreview()
      ) {
        const front = layerRefs.current[S.frontImg];
        if (front) {
          const v = document.createElement("video");
          v.className = styles.previewVideo;
          v.muted = true;
          v.loop = true;
          v.playsInline = true;
          v.setAttribute("playsinline", "");
          v.setAttribute("aria-hidden", "true");
          const c = coverOf(cur.p);
          v.src = loopOf(c);
          const poster = stillAt(c, 1600);
          if (poster) v.poster = poster;
          front.appendChild(v);
          v.play().catch(() => {});
          S.preview = { key: S.shownKey, el: v };
        }
      }

      // Rows
      S.appear = Math.min(1, S.appear + dt / 0.7);
      const ap = 1 - (1 - S.appear) ** 3;
      const u = L.rowH;
      const half = (L.listBottom - L.listTop) / u / 2 + 2;
      const focusY = L.focus - L.listTop;
      const first = Math.ceil(S.pos - half - (L.focus - (L.listTop + L.listBottom) / 2) / u);
      let used = 0;
      if (n) {
        for (let k = first; used < POOL; k++) {
          const y = focusY + (k - S.pos) * u;
          if (y > L.listBottom - L.listTop + u) break;
          const el = rowRefs.current[used++];
          if (!el) continue;
          const r = R[wrap(k, n)];
          const key = `${r.n}|${r.p.slug}`;
          if (el.dataset.key !== key) {
            el.dataset.key = key;
            const c = el.children;
            c[0].textContent = String(r.n).padStart(3, "0");
            c[1].textContent = r.p.title;
            c[2].textContent = [r.p.destination, r.p.year].filter(Boolean).join(" · ");
            c[3].textContent = r.p.category;
          }
          el.dataset.k = String(k);
          let c = clamp(1 - Math.abs(k - S.pos), 0, 1);
          c = c * c * (3 - 2 * c);
          if (S.hoverK === k) c = Math.max(c, 0.55);
          const a = lerp(0.5, 1, c);
          el.style.color = `rgba(255,255,255,${a.toFixed(3)})`;
          el.style.transform = `translate3d(0,${(y - u / 2 + (1 - ap) * 14).toFixed(2)}px,0)`;
          el.style.opacity = String(ap);
          el.style.visibility = "visible";
        }
      }
      for (let k = used; k < POOL; k++) {
        const el = rowRefs.current[k];
        if (el && el.style.visibility !== "hidden") {
          el.style.visibility = "hidden";
          delete el.dataset.k;
        }
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", measure);
      clearTimeout(S.snapTimer);
      clearTimeout(S.announceTimer);
      root.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
      root.removeEventListener("pointerleave", onLeave);
      dropPreview();
      resetRef.current = () => {};
    };
  }, []);

  const empty = rows.length === 0;

  return (
    <div
      ref={rootRef}
      className={styles.root}
      tabIndex={0}
      role="region"
      aria-label="Selected work. Use the up and down arrow keys to browse and Enter to open a project."
    >
      {showFilters ? (
        <div ref={tabsRef} className={`${styles.tabs} ${styles.enter}`} role="group" aria-label="Filter by category">
          {[{ label: "All", value: "" as const }, ...cats.map((c) => ({ label: CFG.filters.labels[c] ?? c, value: c }))].map(
            (t) => (
              <button
                key={t.label}
                type="button"
                data-tab=""
                className={`${railHost} ${styles.tab}`}
                aria-pressed={filter === t.value}
                onClick={() => setFilter(t.value)}
                onPointerEnter={(e) => {
                  if (e.pointerType === "mouse") playLetterSwap(e.currentTarget);
                }}
              >
                <LetterSwapInline text={t.label} />
                <Rail />
              </button>
            ),
          )}
        </div>
      ) : null}

      {[0, 1].map((k) => (
        <p
          key={k}
          ref={(el) => void (descRefs.current[k] = el)}
          className={`${styles.desc} ${styles.enterSoft}`}
          aria-hidden="true"
        />
      ))}

      <div ref={imgRef} className={`${styles.preview} ${styles.enterLate}`} data-img="" aria-hidden="true">
        {[0, 1].map((k) => (
          <div key={k} ref={(el) => void (layerRefs.current[k] = el)} className={styles.layer}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt="" draggable={false} decoding="async" style={{ display: "none" }} />
            <span className={styles.phLabel} />
          </div>
        ))}
      </div>

      <div ref={listRef} className={styles.list} aria-hidden="true">
        {Array.from({ length: POOL }, (_, k) => (
          <div key={k} ref={(el) => void (rowRefs.current[k] = el)} className={styles.row}>
            <span />
            <span className={styles.name} />
            <span />
            <span />
          </div>
        ))}
      </div>

      {empty ? <p className={styles.empty}>Nothing here yet</p> : null}

      <p ref={liveRef} className="sr-only" aria-live="polite" />
      <nav className="sr-only" aria-label="All projects">
        <ul>
          {rows.map((r) => (
            <li key={r.p.slug}>
              <Link href={projectHref(r.p)} tabIndex={-1}>
                {r.p.title}, {r.p.category}
                {r.p.destination ? `, ${r.p.destination}` : ""}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

/** Letters split for the hover swap, without the extra screen-reader copy (the button has its own text). */
function LetterSwapInline({ text }: { text: string }) {
  return (
    <span style={{ whiteSpace: "nowrap" }}>
      {Array.from(text).map((ch, i) => (
        <span key={i} style={{ display: "inline-block", overflow: "hidden", verticalAlign: "top" }}>
          <span data-ls-ch="" style={{ display: "inline-block" }}>
            {ch === " " ? " " : ch}
          </span>
        </span>
      ))}
    </span>
  );
}
