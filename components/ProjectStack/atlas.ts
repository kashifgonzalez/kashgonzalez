/**
 * Packs every carousel image into one square canvas (a texture atlas) so the shader
 * can draw the whole strip with a single texture. Missing images become placeholders.
 */

export type AtlasEntry = { title: string; still: string };

export type Atlas = {
  canvas: HTMLCanvasElement;
  cols: number;
  rows: number;
  stride: [number, number];
  cell: [number, number];
  count: number;
};

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    let done = false;
    const finish = (v: HTMLImageElement | null) => {
      if (!done) {
        done = true;
        resolve(v);
      }
    };
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    setTimeout(() => finish(null), 15000);
    img.src = src;
  });
}

/** Draw an image into a box, cropping it to fill (like object-fit: cover, centred). */
function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const ir = iw / ih;
  const br = w / h;
  let sw = iw;
  let sh = ih;
  let sx = 0;
  let sy = 0;
  if (ir > br) {
    sw = ih * br;
    sx = (iw - sw) / 2;
  } else {
    sh = iw / br;
    sy = (ih - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

/** Stand-in tile: a quiet dark gradient with the entry's name, until real media is added. */
function drawPlaceholder(
  ctx: CanvasRenderingContext2D,
  title: string,
  index: number,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const hue = (index * 47) % 360;
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, `hsl(${hue}, 12%, 24%)`);
  g.addColorStop(1, `hsl(${(hue + 40) % 360}, 10%, 9%)`);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);

  // The same image fills the screen behind the strip, zoomed to cover it, so only a middle
  // window survives the crop (about 31% of the width on tall phones, 50% of the height on
  // ultra-wide screens). Labels stay centred inside that window so they're never cut off.
  const font = (px: number) => `${Math.round(px)}px ui-monospace, "DM Mono", monospace`;
  const maxW = w * 0.24;
  let size = h * 0.05;
  const words = title.toUpperCase().split(/\s+/).filter(Boolean);
  const wrap = () => {
    ctx.font = font(size);
    const lines: string[] = [];
    for (const word of words) {
      const last = lines[lines.length - 1];
      if (last && ctx.measureText(`${last} ${word}`).width <= maxW) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    return lines;
  };
  let lines = wrap();
  while (size > 6 && (lines.length > 3 || lines.some((l) => ctx.measureText(l).width > maxW))) {
    size *= 0.92;
    lines = wrap();
  }

  const cx = x + w / 2;
  const lineH = size * 1.2;
  const tag = Math.min(h * 0.03, size * 0.75);
  const blockH = tag * 1.8 + lines.length * lineH;
  let ty = y + h / 2 - blockH / 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  ctx.font = font(tag);
  ctx.fillText("PLACEHOLDER", cx, ty);
  ty += tag * 1.8;
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.font = font(size);
  for (const line of lines) {
    ctx.fillText(line, cx, ty);
    ty += lineH;
  }
  ctx.textAlign = "start";
}

/** Grid that gives the biggest cells for `count` images in a square atlas of `size` px. */
function bestGrid(count: number, size: number, aspect: number) {
  let best = { cols: 1, rows: count, cw: 0 };
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    const cw = Math.min(size / cols, (size / rows) * aspect);
    if (cw > best.cw) best = { cols, rows, cw };
  }
  return best;
}

/** Width in px each image gets in the atlas: load photos at least this wide, no wider. */
export const atlasCellWidth = (count: number, size: number, aspect: number) =>
  Math.floor(bestGrid(Math.max(1, count), size, aspect).cw);

export function buildAtlas(
  entries: AtlasEntry[],
  images: (HTMLImageElement | null)[],
  size: number,
  aspect: number,
): Atlas | null {
  const count = Math.max(1, entries.length);
  const best = bestGrid(count, size, aspect);
  const strideX = Math.floor(size / best.cols);
  const strideY = Math.floor(size / best.rows);
  const cw = Math.min(strideX - 4, Math.floor((strideY - 4) * aspect));
  const ch = Math.floor(cw / aspect);

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#111";
  ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingQuality = "high";

  for (let i = 0; i < count; i++) {
    const x = (i % best.cols) * strideX;
    const y = Math.floor(i / best.cols) * strideY;
    const img = images[i];
    if (img) drawCover(ctx, img, x, y, cw, ch);
    else drawPlaceholder(ctx, entries[i]?.title ?? "Project", i, x, y, cw, ch);
  }

  return {
    canvas,
    cols: best.cols,
    rows: best.rows,
    stride: [strideX / size, strideY / size],
    cell: [cw / size, ch / size],
    count,
  };
}
