/**
 * npm run icons [-- path/to/master.png]
 *
 * Makes every browser and phone icon from one square master image (at least 512 × 512):
 *   app/favicon.ico          16, 32 and 48 px, for browser tabs and bookmarks
 *   app/icon.png             32 px, for modern browsers
 *   app/apple-icon.png       180 px, for iPhone/iPad home screens
 *   public/icons/icon-192.png, icon-512.png   for Android home screens (see app/manifest.ts)
 * Next.js links them in every page automatically. Default master: design/favicon/final-512.png
 * (copy the approved concept there). Uses sharp, already installed for `npm run media`.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const master = path.resolve(root, process.argv[2] || "design/favicon/final-512.png");
if (!fs.existsSync(master)) {
  console.error(`No master icon at ${path.relative(root, master)}. Copy the approved concept there first.`);
  process.exit(1);
}
const meta = await sharp(master).metadata();
if (meta.width !== meta.height || meta.width < 512) {
  console.error(`The master must be square and at least 512 px (got ${meta.width} × ${meta.height}).`);
  process.exit(1);
}

// RGBA PNGs: icon readers (Next.js included) reject .ico images without an alpha channel.
const png = (size) =>
  sharp(master).resize(size, size, { kernel: "lanczos3" }).ensureAlpha().png({ compressionLevel: 9 }).toBuffer();
const out = (rel, buf) => {
  const file = path.join(root, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
  console.log(`  ${rel.padEnd(28)} ${(buf.length / 1024).toFixed(1)} KB`);
};

// .ico holding PNG images (supported by every current browser).
async function ico(sizes) {
  const imgs = await Promise.all(sizes.map(png));
  const header = Buffer.alloc(6 + 16 * imgs.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(imgs.length, 4);
  let offset = header.length;
  imgs.forEach((img, i) => {
    const e = 6 + 16 * i;
    header.writeUInt8(sizes[i] >= 256 ? 0 : sizes[i], e);
    header.writeUInt8(sizes[i] >= 256 ? 0 : sizes[i], e + 1);
    header.writeUInt16LE(1, e + 4); // colour planes
    header.writeUInt16LE(32, e + 6); // bits per pixel
    header.writeUInt32LE(img.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += img.length;
  });
  return Buffer.concat([header, ...imgs]);
}

console.log(`Icons from ${path.relative(root, master)}:`);
out("app/favicon.ico", await ico([16, 32, 48]));
out("app/icon.png", await png(32));
out("app/apple-icon.png", await png(180));
out("public/icons/icon-192.png", await png(192));
out("public/icons/icon-512.png", await png(512));
console.log("Done. Restart `npm run dev` (or rebuild) to see the new icons.");
