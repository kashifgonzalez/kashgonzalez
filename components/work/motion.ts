/**
 * Small motion helpers shared by the Work index, the project gallery and the homepage
 * carousel's open transition. Curves and timings are the reference template's.
 */

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const wrap = (i: number, n: number) => ((i % n) + n) % n;

export const easeInOutQuart = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

/** CSS-style cubic-bezier(x1, y1, x2, y2) evaluated at progress t. */
export function bezier(x1: number, y1: number, x2: number, y2: number, t: number) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const bx = (s: number) => ((1 - 3 * x2 + 3 * x1) * s + (3 * x2 - 6 * x1)) * s * s + 3 * x1 * s;
  const by = (s: number) => ((1 - 3 * y2 + 3 * y1) * s + (3 * y2 - 6 * y1)) * s * s + 3 * y1 * s;
  let lo = 0;
  let hi = 1;
  let s = t;
  for (let k = 0; k < 24; k++) {
    const x = bx(s);
    if (Math.abs(x - t) < 1e-5) break;
    if (x < t) lo = s;
    else hi = s;
    s = (lo + hi) / 2;
  }
  return by(s);
}

/** Template timings for opening a project. */
export const OPEN = {
  flip: 1.1, // Work preview → centre of the gallery strip (s)
  cover: 1.05, // homepage card → full-screen backdrop (s)
  coverShade: 0.8,
  reveal: 0.9,
  stagger: 0.09,
  slide: 0.9, // neighbours sliding out from the centre
  slideEase: [0.76, 0, 0.24, 1] as const,
};

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Dark tinted gradient used for placeholder media, matching the carousel's placeholder cards. */
export function placeholderBg(hue: number) {
  const h = ((hue % 360) + 360) % 360;
  return `linear-gradient(135deg, hsl(${h} 12% 24%), hsl(${(h + 40) % 360} 10% 9%))`;
}

/** Don't autoplay preview loops for people saving data. */
export function canAutoplayPreview() {
  if (typeof navigator === "undefined") return false;
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return !c?.saveData && !prefersReducedMotion();
}
