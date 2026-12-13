/**
 * The open-project transition (same idea as the template): the picture you clicked is lifted
 * out of the page as a fixed copy, the route changes, and the project page "claims" the copy
 * and flies it into place before revealing the rest of the gallery.
 *
 *  - "flip":  from the Work preview into the centre of the gallery strip.
 *  - "cover": from the homepage card out to fill the screen as the backdrop.
 */

export type HandoffMode = "flip" | "cover";
export type Rect = { x: number; y: number; w: number; h: number };

export type Handoff = {
  el: HTMLDivElement;
  shade: HTMLDivElement | null;
  mode: HandoffMode;
  slug: string;
  from: Rect;
  born: number;
  claimed: boolean;
};

let pending: Handoff | null = null;

export function launchHandoff(opts: {
  mode: HandoffMode;
  slug: string;
  rect: Rect;
  src?: string;
  background?: string;
}) {
  if (typeof document === "undefined") return;
  dropHandoff();
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  const { x, y, w, h } = opts.rect;
  el.style.cssText =
    `position:fixed;margin:0;padding:0;overflow:hidden;pointer-events:none;` +
    `background:${opts.background || "#000"};` +
    `z-index:${opts.mode === "cover" ? 4 : 2147483000};` +
    `left:${x}px;top:${y}px;width:${w}px;height:${h}px;`;
  if (opts.src) {
    const img = document.createElement("img");
    img.src = opts.src;
    img.alt = "";
    img.style.cssText = "display:block;width:100%;height:100%;object-fit:cover;";
    el.appendChild(img);
  }
  let shade: HTMLDivElement | null = null;
  if (opts.mode === "cover") {
    shade = document.createElement("div");
    shade.style.cssText = "position:absolute;inset:0;background:#000;opacity:0;";
    el.appendChild(shade);
  }
  document.body.appendChild(el);
  const hand: Handoff = { el, shade, mode: opts.mode, slug: opts.slug, from: opts.rect, born: Date.now(), claimed: false };
  pending = hand;
  // If nothing claims it (navigation failed), fade it away.
  window.setTimeout(() => {
    if (pending === hand && !hand.claimed) dropHandoff(0.35);
  }, 3500);
}

/** Called by the project page. Returns the copy to animate, if one is waiting for this slug. */
export function claimHandoff(slug: string): Handoff | null {
  const h = pending;
  if (!h || h.claimed || h.slug !== slug || Date.now() - h.born > 4000 || !h.el.isConnected) return null;
  h.claimed = true;
  return h;
}

/** Give an unfinished handoff back (React strict mode re-runs effects in development). */
export function releaseHandoff(h: Handoff) {
  if (pending === h && h.el.isConnected) h.claimed = false;
}

export function finishHandoff(h: Handoff, fade: number) {
  if (pending === h) pending = null;
  fadeOut(h.el, fade);
}

function dropHandoff(fade = 0) {
  const h = pending;
  pending = null;
  if (h) fadeOut(h.el, fade);
}

function fadeOut(el: HTMLElement, s: number) {
  if (s <= 0) {
    el.remove();
    return;
  }
  el.style.transition = `opacity ${s}s ease`;
  el.style.opacity = "0";
  window.setTimeout(() => el.remove(), s * 1000 + 60);
}
