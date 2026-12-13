"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { placeholderHue, stillFor, type PortfolioItem } from "@/content/portfolio";
import { launchHandoff } from "@/components/work/handoff";
import { canAutoplayPreview, placeholderBg } from "@/components/work/motion";
import { Media } from "@/components/media/Media";
import { atlasCellWidth, buildAtlas, loadImage } from "./atlas";
import { stackConfig as CFG } from "./config";
import { VERTEX, fragment } from "./shaders";
import { playIntro, playTick, unlockAudioSoon } from "./tick";
import { workConfig } from "@/components/work/config";
import styles from "./ProjectStack.module.css";

/**
 * Homepage carousel: an endless strip of project cards drawn with WebGL. It runs across the
 * screen on phones and top to bottom on tablet/desktop (as in the template).
 * Drag, swipe, scroll (mouse wheel or trackpad) or use the arrow keys; it always settles
 * on a card. Clicking a card beside the centre brings it to the centre; clicking the
 * centre card opens its page (when it has one).
 */

const LIST_ROWS = 11; // name/category rows kept in the page (5 either side of the centre)
const BAR = { height: 87, width: 6, pitch: 11 }; // loading bars, css px (template)
const SPRING = 95;
const DAMPING = 2 * Math.sqrt(SPRING) * 0.98;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const wrap = (i: number, n: number) => ((i % n) + n) % n;

type Phase = "load" | "intro" | "done";

/** The homepage starts with only the loader on screen (main[data-loading] hides the rest). */
const revealChrome = (el: Element) => el.closest("main")?.removeAttribute("data-loading");

export function ProjectStack({ items }: { items: PortfolioItem[] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nameRefs = useRef<(HTMLDivElement | null)[]>([]);
  const catRefs = useRef<(HTMLDivElement | null)[]>([]);
  const liveRef = useRef<HTMLParagraphElement>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const [noGL, setNoGL] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas || !items.length) return;

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      premultipliedAlpha: true,
      powerPreference: "high-performance",
    }) as WebGLRenderingContext | null;
    if (!gl) {
      setNoGL(true);
      return;
    }

    // --- program -----------------------------------------------------------
    const lodExt = gl.getExtension("EXT_shader_texture_lod");
    // Compiling the shader can take hundreds of ms on phones. Asking for its status straight
    // away would freeze the page until it's done, so the status is only read once the GPU
    // reports it finished (KHR_parallel_shader_compile) or a couple of frames have passed.
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const vs = compile(gl.VERTEX_SHADER, VERTEX);
    const fs = compile(gl.FRAGMENT_SHADER, fragment(!!lodExt));
    const prog = gl.createProgram();
    if (!vs || !fs || !prog) {
      setNoGL(true);
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    const parallel = gl.getExtension("KHR_parallel_shader_compile") as { COMPLETION_STATUS_KHR: number } | null;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

    const names = [
      "uRes", "uDpr", "uAtlas", "uGrid", "uCell", "uStride", "uCount", "uTexAlong",
      "uPos", "uGrow", "uShow", "uProgress", "uMaskT", "uReady", "uSlide", "uBar",
      "uVert", "uFlat", "uStrength", "uSqueeze", "uStretch", "uBlur", "uChroma",
      "uEase", "uBgOn", "uBgDim", "uBgZoom", "uBgCycle", "uAspect", "uWipe", "uDrift",
      "uVideo", "uVidOn", "uVidIdx", "uVidScale",
    ] as const;
    const U = {} as Record<(typeof names)[number], WebGLUniformLocation | null>;
    let progReady = false;
    let waitFrames = 0;
    /** Runs once the program has linked. False if it failed (falls back to the plain strip). */
    const finishProgram = () => {
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.error(
          "ProjectStack shader:",
          gl.getShaderInfoLog(vs) || gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(prog),
        );
        return false;
      }
      gl.useProgram(prog);
      const aPos = gl.getAttribLocation(prog, "aPos");
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      names.forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));
      gl.uniform1i(U.uAtlas, 0);
      gl.uniform1i(U.uVideo, 1);
      return true;
    };

    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([10, 10, 10, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    // Second texture: frames of the one video playing in the centre card.
    const vtex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, vtex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.activeTexture(gl.TEXTURE0);

    // --- state -------------------------------------------------------------
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const list = itemsRef.current;
    const count = list.length;
    const S = {
      pos: 0,
      target: 0,
      vel: 0,
      dragging: false,
      moved: false,
      downT: 0,
      downX: 0,
      downY: 0,
      dragStart: 0,
      downRow: null as HTMLElement | null,
      samples: [] as { t: number; p: number }[],
      lastNotch: 0,
      snapTimer: 0 as unknown as ReturnType<typeof setTimeout>,
      lastIdx: 0,
      lastTick: 0,
      phase: "load" as Phase,
      t0: 0,
      introStart: 0,
      prog: 0,
      ready: 0,
      imgProgress: 0,
      atlasReady: false,
      grid: [1, 1],
      cell: [1, 1],
      stride: [1, 1],
      texSize: 1,
      // layout (css px)
      W: 1,
      H: 1,
      dpr: 1,
      along: 1, // card size along the strip
      cross: 1, // card size across it
      cardW: 1, // card size on screen
      cardH: 1,
      vert: false,
      gap: 0,
      flat: 0.5,
    };

    // --- atlas -------------------------------------------------------------
    let cancelled = false;
    const maxTex = (gl.getParameter(gl.MAX_TEXTURE_SIZE) as number) || 4096;
    const size = Math.min(maxTex, window.innerWidth < CFG.mobileBreakpoint ? 2048 : 4096);
    // Fetch each photo at the size it's drawn in the atlas, not the full original.
    const cellW = atlasCellWidth(count, size, CFG.aspect);
    const stills = list.map((i) => stillFor(i, cellW));
    const total = stills.filter(Boolean).length;
    let loaded = 0;
    S.imgProgress = total ? 0 : 1;
    Promise.all(
      stills.map((src) =>
        loadImage(src).then((img) => {
          if (src) S.imgProgress = ++loaded / total;
          return img;
        }),
      ),
    ).then((imgs) => {
      if (cancelled) return;
      const atlas = buildAtlas(
        list.map((i, k) => ({ title: i.title, still: stills[k] })),
        imgs,
        size,
        CFG.aspect,
      );
      if (!atlas) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);
      if (lodExt) {
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      }
      S.grid = [atlas.cols, atlas.rows];
      S.cell = atlas.cell;
      S.stride = atlas.stride;
      S.texSize = atlas.canvas.width;
      S.atlasReady = true;
    });

    // --- adaptive quality ---------------------------------------------------------
    // Only while the carousel is actually moving do we time frames. If they're consistently
    // slow (two-thirds of frames under 30 fps), the canvas resolution drops one small step
    // (15%; never more than one step every 2 s, never below 60%), and never goes back up, so it can't flicker between
    // levels. Capable devices never leave full resolution.
    const Q = { scale: 1, slow: 0, n: 0, time: 0, lastStep: 0, start: 0 };
    let dirty = true; // something changed that needs a redraw

    // --- layout ------------------------------------------------------------
    const layout = () => {
      const r = root.getBoundingClientRect();
      S.W = Math.max(1, r.width);
      S.H = Math.max(1, r.height);
      // Render scale: full quality unless the device proves too slow (see the frame loop).
      const base = Math.min(2, window.devicePixelRatio || 1);
      S.dpr = Math.max(Math.min(base, 0.5), base * Q.scale);
      const mobile = S.W < CFG.mobileBreakpoint;
      const m = mobile ? CFG.mobile : CFG.desktop;
      let cardW = S.W * m.width;
      let cardH = cardW / CFG.aspect;
      if (cardH > S.H * m.maxHeight) {
        cardH = S.H * m.maxHeight;
        cardW = cardH * CFG.aspect;
      }
      S.vert = !mobile && CFG.desktop.vertical;
      S.cardW = cardW;
      S.cardH = cardH;
      S.along = S.vert ? cardH : cardW;
      S.cross = S.vert ? cardW : cardH;
      S.gap = m.gap;
      const flatLen = m.flatSlides * (S.along + m.gap) - m.gap;
      const half = (S.vert ? S.H : S.W) / 2;
      S.flat = clamp((flatLen / 2 / half) * 0.985, 0.15, 0.95);
      const w = Math.round(S.W * S.dpr);
      const h = Math.round(S.H * S.dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      dirty = true;
    };
    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(root);

    // --- interaction -------------------------------------------------------
    const interactive = () => S.phase === "done";
    const pitch = () => S.along + S.gap;

    let opening = false;
    const open = (n: number) => {
      const item = list[wrap(n, count)];
      if (!item?.href || opening) return;
      opening = true;
      // The centre card lifts out and grows into the project page's backdrop (template "cover").
      if (!reduced) {
        const r = root.getBoundingClientRect();
        const src = stillFor(item, 2400);
        launchHandoff({
          mode: "cover",
          slug: item.slug,
          rect: { x: r.left + S.W / 2 - S.cardW / 2, y: r.top + S.H / 2 - S.cardH / 2, w: S.cardW, h: S.cardH },
          src,
          background: src ? "#000" : placeholderBg(placeholderHue(item.slug)),
        });
      }
      routerRef.current.push(item.href);
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (!interactive()) return;
      let d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (e.deltaMode === 1) d *= 16;
      else if (e.deltaMode === 2) d *= S.vert ? S.H : S.W;
      const now = performance.now();
      if (Math.abs(d) >= 60) {
        // mouse wheel notch: one card per notch
        if (now - S.lastNotch > 70) {
          S.target = Math.round(S.target) + (d > 0 ? 1 : -1);
          S.lastNotch = now;
        }
      } else {
        // trackpad: follow the fingers, then settle
        S.target += (d / (pitch() * 0.55)) * CFG.scroll.wheel;
      }
      S.target = clamp(S.target, S.pos - 4, S.pos + 4);
      clearTimeout(S.snapTimer);
      S.snapTimer = setTimeout(() => (S.target = Math.round(S.target)), 130);
    };

    const onDown = (e: PointerEvent) => {
      unlockAudioSoon(workConfig.sound.reverb);
      if (!interactive() || (e.pointerType === "mouse" && e.button !== 0)) return;
      S.dragging = true;
      S.moved = false;
      S.downT = performance.now();
      S.downX = e.clientX;
      S.downY = e.clientY;
      S.dragStart = S.pos;
      S.samples = [{ t: S.downT, p: S.pos }];
      S.vel = 0;
      const t = e.target as HTMLElement | null;
      S.downRow = t?.closest?.("[data-row]") ?? null;
      try {
        root.setPointerCapture(e.pointerId);
      } catch {}
      root.style.cursor = "grabbing";
    };

    const onMove = (e: PointerEvent) => {
      if (!S.dragging) {
        if (e.pointerType === "mouse" && interactive()) {
          const t = e.target as HTMLElement | null;
          root.style.cursor = t?.closest?.("[data-row]") ? "pointer" : "grab";
        }
        return;
      }
      const dx = e.clientX - S.downX;
      const dy = e.clientY - S.downY;
      if (Math.abs(dx) + Math.abs(dy) > 6) S.moved = true;
      S.pos = S.dragStart - ((S.vert ? dy : dx) / pitch()) * CFG.scroll.drag;
      S.target = S.pos;
      const now = performance.now();
      S.samples.push({ t: now, p: S.pos });
      while (S.samples.length > 2 && now - S.samples[0].t > 110) S.samples.shift();
    };

    const onUp = (e: PointerEvent) => {
      if (!S.dragging) return;
      S.dragging = false;
      root.style.cursor = "grab";
      try {
        root.releasePointerCapture(e.pointerId);
      } catch {}
      const now = performance.now();
      if (!S.moved && now - S.downT < 400) {
        // a tap or click
        if (S.downRow) {
          const n = Number(S.downRow.getAttribute("data-row"));
          if (n === Math.round(S.pos)) open(n);
          else S.target = n;
          return;
        }
        const r = root.getBoundingClientRect();
        // distance from the centre along the strip
        const x = S.vert ? e.clientY - r.top - S.H / 2 : e.clientX - r.left - S.W / 2;
        if (Math.abs(x) > S.along / 2) {
          const steps = clamp(Math.round(x / pitch()), -3, 3) || (x > 0 ? 1 : -1);
          S.target = Math.round(S.target) + steps;
        } else open(Math.round(S.pos));
        return;
      }
      // a flick: carry on in the same direction, then settle on a card
      let v = 0;
      const a = S.samples[0];
      const b = S.samples[S.samples.length - 1];
      if (S.samples.length > 1 && b.t > a.t) v = (b.p - a.p) / ((b.t - a.t) / 1000);
      S.vel = clamp(v, -14, 14);
      S.target = Math.round(S.pos + clamp(v * 0.22, -4, 4));
    };

    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (!interactive() || (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)))
        return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === "PageDown") {
        S.target = Math.round(S.target) + 1;
        e.preventDefault();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp" || e.key === "PageUp") {
        S.target = Math.round(S.target) - 1;
        e.preventDefault();
      } else if (e.key === "Enter" && t === root) {
        open(Math.round(S.pos));
      }
    };
    const onGesture = () => unlockAudioSoon(workConfig.sound.reverb);

    root.addEventListener("wheel", onWheel, { passive: false });
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onUp);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keydown", onGesture, true);
    window.addEventListener("touchend", onGesture, true);
    window.addEventListener("click", onGesture, true);

    // --- live video in the centre card ------------------------------------------
    // Only the settled centre card plays, muted and looping, using its light preview file.
    // Everything else stays a still (its poster), so at most one video is ever downloading.
    const V = {
      el: null as HTMLVideoElement | null,
      idx: -1,
      ready: false,
      fresh: false,
      on: 0,
      settledAt: 0,
      scale: [1, 1] as [number, number],
    };
    const loopsAllowed = canAutoplayPreview();
    const stopVideo = () => {
      const v = V.el;
      if (v) {
        v.pause();
        v.removeAttribute("src");
        v.load(); // releases the network connection and decoder
      }
      V.el = null;
      V.idx = -1;
      V.ready = false;
      V.on = 0;
    };
    const startVideo = (i: number) => {
      stopVideo();
      const src = list[i]?.loop;
      if (!src || !loopsAllowed) return;
      const v = document.createElement("video");
      v.muted = true;
      v.defaultMuted = true;
      v.loop = true;
      v.playsInline = true;
      v.setAttribute("playsinline", "");
      v.setAttribute("muted", "");
      v.crossOrigin = "anonymous"; // lets WebGL read frames if videos move to a media host
      v.preload = "auto";
      v.src = src;
      V.el = v;
      V.idx = i;
      const onFrame = () => {
        if (V.el !== v) return;
        V.fresh = true;
        (v as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number }).requestVideoFrameCallback?.(onFrame);
      };
      v.addEventListener(
        "loadeddata",
        () => {
          if (V.el !== v || !v.videoWidth) return;
          // Fill the card like the stills do: crop the longer side, never stretch.
          const r = v.videoWidth / v.videoHeight;
          V.scale = r > CFG.aspect ? [CFG.aspect / r, 1] : [1, r / CFG.aspect];
          V.ready = true;
          V.fresh = true;
          onFrame();
        },
        { once: true },
      );
      v.play().catch(() => {});
    };
    const onVisibility = () => {
      if (!V.el) return;
      if (document.hidden) V.el.pause();
      else V.el.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisibility);
    const hasRVFC = "requestVideoFrameCallback" in HTMLVideoElement.prototype;

    // --- frame loop --------------------------------------------------------
    const { loader, lists, lens, background } = CFG;
    let raf = 0;
    let last = 0;

    // What was last drawn, to tell when the screen is genuinely still.
    const drawn = { pos: NaN, ready: -1, vid: -1, phase: "" as Phase | "" };
    let drewLast = false;

    const frame = (ms: number) => {
      raf = requestAnimationFrame(frame);
      if (!progReady) {
        if (parallel ? !gl.getProgramParameter(prog, parallel.COMPLETION_STATUS_KHR) : ++waitFrames < 2) return;
        if (!finishProgram()) {
          cancelAnimationFrame(raf);
          setNoGL(true);
          return;
        }
        progReady = true;
      }
      const t = ms / 1000;
      const rawDt = last ? t - last : 0;
      const dt = last ? clamp(rawDt, 0.001, 0.05) : 0.016;
      last = t;

      // Time consecutive drawn frames while moving; step resolution down if they're slow.
      Q.start ||= t;
      // A sample is 30 frames, or 1.5 s of drawing on a slow device (min 4 frames).
      // Frames over 0.5 s aren't the device being slow: browsers drop hidden, minimised or
      // background pages to one frame a second (some still report "visible"). They reset the
      // sample, so a fast device is never downgraded because it was briefly in the background.
      if (rawDt >= 0.5 || document.hidden) {
        Q.n = 0;
        Q.slow = 0;
        Q.time = 0;
      } else if (drewLast && rawDt > 0 && t - Q.start > 1) {
        Q.n++;
        Q.time += rawDt;
        if (rawDt > 1 / 30) Q.slow++;
        if (Q.n >= 30 || (Q.time >= 1.5 && Q.n >= 4)) {
          if (Q.slow > Q.n * 0.66 && Q.scale > 0.6 && t - Q.lastStep > 2) {
            Q.scale = Math.max(0.6, Q.scale - 0.15);
            Q.lastStep = t;
            layout();
          }
          Q.n = 0;
          Q.slow = 0;
          Q.time = 0;
        }
      }

      S.ready += ((S.atlasReady ? 1 : 0) - S.ready) * Math.min(1, dt * (S.phase === "done" ? 10 : 4));

      // loader → intro → done
      let grow = 1;
      let show = 1;
      let progress = 1;
      let maskT = 99;
      let bgCycle = -1;
      if (S.phase !== "done") {
        S.t0 ||= t;
        if (reduced && S.atlasReady) {
          S.phase = "done";
          revealChrome(root);
        } else {
          const goal = Math.min(clamp((t - S.t0) / loader.duration, 0, 1), S.imgProgress);
          S.prog += (goal - S.prog) * Math.min(1, dt * 8);
          if (goal >= 1 && S.prog > 0.985 && S.atlasReady && !S.introStart) S.introStart = t + 0.25;
          progress = S.prog;
          grow = 0;
          show = 0;
          maskT = -1;
          if (!S.introStart && loader.cycle > 0) bgCycle = Math.floor((t - S.t0) / loader.cycle) % count;
          if (S.introStart && t >= S.introStart) {
            if (S.phase === "load") {
              revealChrome(root); // menu, title and footer fade in with the cards
              if (CFG.introSound.enabled) playIntro(CFG.introSound.volume); // cinematic whoosh + boom
            }
            S.phase = "intro";
            const e = (t - S.introStart) / loader.intro;
            grow = easeInOutCubic(clamp(e / 0.78, 0, 1));
            show = easeOutCubic(clamp((e - 0.3) / 0.7, 0, 1));
            maskT = t - S.introStart;
            const wipeEnd = loader.wipe.photoDelay + loader.wipe.duration + loader.wipe.stagger * 9;
            if (e >= 1 && maskT >= wipeEnd) S.phase = "done";
          }
        }
      }

      // spring towards the target card
      if (!S.dragging) {
        const acc = (S.target - S.pos) * SPRING - S.vel * DAMPING;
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
        if (S.phase === "done") {
          const now = performance.now();
          if (CFG.sound.enabled && now - S.lastTick > 38) {
            S.lastTick = now;
            // Exactly the Work page's click: same volume, reverb and voice (one setting, two pages).
            playTick(workConfig.sound.volume, workConfig.sound.reverb, "knock");
          }
          const it = list[wrap(idx, count)];
          if (liveRef.current) liveRef.current.textContent = `${it.title}, ${it.category}. ${wrap(idx, count) + 1} of ${count}`;
        }
      }

      // centre-card video: start once a card has been settled for a moment, fade out on move
      const centre = wrap(idx, count);
      const settled = S.phase === "done" && !S.dragging && Math.abs(S.pos - idx) < 0.02 && Math.abs(S.vel) < 0.05;
      if (!settled) V.settledAt = 0;
      else if (!V.settledAt) V.settledAt = t;
      if (settled && t - V.settledAt > 0.35 && V.idx !== centre && list[centre]?.loop) startVideo(centre);
      const vidGoal = V.ready && V.idx === centre && Math.abs(S.pos - idx) < 0.35 ? 1 : 0;
      V.on += (vidGoal - V.on) * Math.min(1, dt * (vidGoal ? 5 : 9));
      if (V.el && V.idx !== centre && V.on < 0.01) stopVideo();
      if (V.el && V.ready && V.on > 0.001 && (V.fresh || !hasRVFC) && V.el.readyState >= 2) {
        V.fresh = false;
        dirty = true; // a new video frame
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, vtex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        try {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, V.el);
        } catch {
          stopVideo(); // e.g. a cross-origin file without CORS: keep the poster
        }
        gl.activeTexture(gl.TEXTURE0);
      }

      // Skip drawing when nothing on screen would change: the canvas keeps its last frame.
      // Any input moves pos/target or sets dragging, so drawing resumes on the very next frame.
      const vidOn = V.ready ? V.on : 0;
      const still =
        !dirty &&
        S.phase === "done" &&
        drawn.phase === "done" &&
        !S.dragging &&
        S.vel === 0 &&
        S.pos === drawn.pos &&
        Math.abs(S.ready - drawn.ready) < 1e-4 &&
        Math.abs(vidOn - drawn.vid) < 1e-4;
      drewLast = !still;
      if (still) return;
      dirty = false;
      drawn.pos = S.pos;
      drawn.ready = S.ready;
      drawn.vid = vidOn;
      drawn.phase = S.phase;

      // draw
      const d = S.dpr;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(U.uRes, canvas.width, canvas.height);
      gl.uniform1f(U.uDpr, d);
      gl.uniform2f(U.uGrid, S.grid[0], S.grid[1]);
      gl.uniform2f(U.uCell, S.cell[0], S.cell[1]);
      gl.uniform2f(U.uStride, S.stride[0], S.stride[1]);
      gl.uniform1f(U.uCount, count);
      gl.uniform1f(U.uTexAlong, S.cell[S.vert ? 1 : 0] * S.texSize);
      gl.uniform1f(U.uVert, S.vert ? 1 : 0);
      gl.uniform1f(U.uPos, S.pos);
      gl.uniform1f(U.uGrow, grow);
      gl.uniform1f(U.uShow, show);
      gl.uniform1f(U.uProgress, progress);
      gl.uniform1f(U.uMaskT, maskT);
      gl.uniform1f(U.uReady, S.ready);
      gl.uniform3f(U.uSlide, S.along * d, S.cross * d, S.gap * d);
      gl.uniform3f(U.uBar, BAR.height * d, BAR.width * d, BAR.pitch * d);
      gl.uniform1f(U.uFlat, S.flat);
      gl.uniform1f(U.uStrength, lens.strength);
      gl.uniform1f(U.uSqueeze, lens.squeeze);
      gl.uniform1f(U.uStretch, lens.stretch);
      gl.uniform1f(U.uBlur, lens.blur);
      gl.uniform1f(U.uChroma, lens.dispersion);
      gl.uniform1f(U.uBgOn, background.enabled ? 1 : 0);
      // Nothing behind the loader: the backdrop stays black while loading and fades in with the intro.
      gl.uniform1f(U.uBgDim, background.dim * show * (0.62 + 0.38 * show));
      gl.uniform1f(U.uBgZoom, background.zoom * (1 + 0.22 * (1 - grow)));
      gl.uniform1f(U.uBgCycle, bgCycle);
      gl.uniform1f(U.uAspect, CFG.aspect);
      gl.uniform4f(U.uWipe, loader.wipe.whiteDelay, loader.wipe.photoDelay, loader.wipe.duration, loader.wipe.stagger);
      gl.uniform1f(U.uDrift, loader.wipe.drift);
      gl.uniform4f(U.uEase, ...loader.wipe.ease);
      gl.uniform1f(U.uVidOn, vidOn);
      gl.uniform1f(U.uVidIdx, V.idx);
      gl.uniform2f(U.uVidScale, V.scale[0], V.scale[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // name + category rows: under the strip (phones) or down the sides (tablet/desktop)
      const fade = clamp((show - 0.55) / 0.45, 0, 1);
      const step = Math.max(20, lists.gap * 0.7);
      const base = Math.floor(S.pos) - 5;
      for (let i = 0; i < LIST_ROWS; i++) {
        const n = base + i;
        const off = n - S.pos;
        const r = Math.abs(off);
        const item = list[wrap(n, count)];
        // phones: a short list under the strip. Tablet/desktop: rows centred on the screen,
        // seven in view, curving inwards towards the current one (template).
        const y = S.vert ? S.H / 2 + off * lists.gap : S.H / 2 + S.cross / 2 + 30 + step * 1.5 + off * step;
        const alpha = S.vert
          ? clamp((3.5 - r) / 1, 0, 1) * fade
          : Math.max(0, 1 - 0.5 * r) * clamp((1.6 - r) / 0.35, 0, 1) * fade;
        const curve = S.vert ? lists.indent * clamp(3 - r, 0, 3) : 0;
        const active = clamp(1 - r * 2.2, 0, 1);
        const shift = active * lists.marker;
        const L = nameRefs.current[i];
        const R = catRefs.current[i];
        if (L) {
          if (L.dataset.row !== String(n)) {
            L.dataset.row = String(n);
            (L.lastChild as HTMLElement).textContent = item.title;
          }
          L.style.transform = `translate3d(${(lists.inset + curve).toFixed(2)}px,${y.toFixed(2)}px,0) translateY(-50%)`;
          L.style.opacity = alpha.toFixed(3);
          L.style.pointerEvents = alpha > 0.2 ? "auto" : "none";
          (L.firstChild as HTMLElement).style.opacity = active.toFixed(3);
          (L.lastChild as HTMLElement).style.transform = `translateX(${shift.toFixed(2)}px)`;
        }
        if (R) {
          if (R.dataset.row !== String(n)) {
            R.dataset.row = String(n);
            (R.firstChild as HTMLElement).textContent = item.category;
          }
          R.style.transform = `translate3d(${(-lists.inset - curve).toFixed(2)}px,${y.toFixed(2)}px,0) translateY(-50%)`;
          R.style.opacity = alpha.toFixed(3);
          R.style.pointerEvents = alpha > 0.2 ? "auto" : "none";
          (R.lastChild as HTMLElement).style.opacity = active.toFixed(3);
          (R.firstChild as HTMLElement).style.transform = `translateX(${(-shift).toFixed(2)}px)`;
        }
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      clearTimeout(S.snapTimer);
      ro.disconnect();
      root.removeEventListener("wheel", onWheel);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keydown", onGesture, true);
      window.removeEventListener("touchend", onGesture, true);
      window.removeEventListener("click", onGesture, true);
      stopVideo();
      document.removeEventListener("visibilitychange", onVisibility);
      gl.deleteTexture(vtex);
      gl.deleteTexture(tex);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [items]);

  useEffect(() => {
    if (noGL && rootRef.current) revealChrome(rootRef.current);
  }, [noGL]);

  if (noGL) return <FallbackStrip items={items} />;

  return (
    <div
      ref={rootRef}
      className={styles.root}
      tabIndex={0}
      role="region"
      aria-roledescription="carousel"
      aria-label="Selected work. Use the arrow keys to browse."
    >
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
      <div className={styles.lists} aria-hidden="true">
        {Array.from({ length: LIST_ROWS }, (_, i) => (
          <div key={`n${i}`} ref={(el) => void (nameRefs.current[i] = el)} className={styles.row}>
            <Marker dir="right" />
            <span className={styles.label} />
          </div>
        ))}
        {Array.from({ length: LIST_ROWS }, (_, i) => (
          <div key={`c${i}`} ref={(el) => void (catRefs.current[i] = el)} className={`${styles.row} ${styles.rowRight}`}>
            <span className={styles.label} />
            <Marker dir="left" />
          </div>
        ))}
      </div>
      <p ref={liveRef} className="sr-only" aria-live="polite" />
      <ul className="sr-only">
        {items.map((it) => (
          <li key={it.slug}>
            {it.title} — {it.category}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Marker({ dir }: { dir: "left" | "right" }) {
  return (
    <svg className={styles.marker} data-dir={dir} width="7" height="8" viewBox="0 0 7 8" aria-hidden="true">
      {dir === "right" ? <path d="M0 0L7 4L0 8Z" fill="currentColor" /> : <path d="M7 0L0 4L7 8Z" fill="currentColor" />}
    </svg>
  );
}

/** Used only if the browser can't run WebGL: a plain swipeable row of the same cards. */
function FallbackStrip({ items }: { items: PortfolioItem[] }) {
  return (
    <div className={styles.fallback} role="region" aria-label="Selected work">
      {items.map((it) => (
        <figure key={it.slug} className={styles.fallbackCard}>
          <Media
            type="image"
            src={stillFor(it)}
            srcSet={it.stillSet}
            sizes="80vw"
            alt={it.alt}
            aspect={CFG.aspect}
            placeholderLabel={it.placeholder ? it.title : undefined}
          />
          <figcaption className={styles.fallbackCaption}>
            <span>{it.title}</span>
            <span>{it.category}</span>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
