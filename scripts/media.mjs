#!/usr/bin/env node
/**
 * npm run media — prepares everything in /media-source for the website.
 *
 *   media-source/projects/lisbon/photo-01.jpg        → responsive WebP versions
 *   media-source/projects/lisbon/reel-01.mp4         → copied as-is (already compressed by you)
 *   media-source/projects/lisbon/reel-01-poster.jpg  → the reel's cover image (responsive WebP)
 *   media-source/projects/lisbon/reel-01-preview.mp4 → optional short, light muted loop
 *
 * Output goes to /public/media (same folders) with a content fingerprint in each file name,
 * so browsers can cache files for a year and still get updates. Sizes, responsive versions,
 * posters and previews are recorded in content/media-manifest.json, which media("…") reads.
 *
 * Photos: orientation fixed from the camera, colour profile kept, location and camera data
 * removed, resized only DOWN (never upscaled), WebP quality 82: no filters, grading or
 * sharpening is added. Re-running only processes new or changed files.
 *
 * Options:  --quality=82   --dry-run (list what would happen)
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const SRC = path.join(ROOT, "media-source");
const OUT = path.join(ROOT, "public", "media");
const MANIFEST = path.join(ROOT, "content", "media-manifest.json");

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? true];
  }),
);
const QUALITY = Number(args.quality) || 82;
const DRY = !!args["dry-run"];
const WIDTHS = [640, 1080, 1600, 2400, 3200];

const IMAGE = new Set([".jpg", ".jpeg", ".png", ".webp", ".tif", ".tiff", ".avif"]);
const VIDEO = new Set([".mp4", ".m4v", ".mov", ".webm"]);
const WEB_VIDEO = new Set([".mp4", ".m4v", ".webm"]);
const MB = 1024 * 1024;

const has = (bin) => {
  try {
    execFileSync(bin, ["-version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
};
const FFMPEG = has("ffmpeg");
const FFPROBE = has("ffprobe");

const posix = (p) => p.split(path.sep).join("/");
const hashOf = (file) => createHash("sha1").update(fs.readFileSync(file)).digest("hex").slice(0, 8);
const slugify = (s) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9/]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/(^-|-$)/g, "");

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    if (d.name.startsWith(".") || d.name.toLowerCase() === "readme.md") return [];
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p) : [p];
  });
}

const warnings = [];
const warn = (m) => warnings.push(m);

// ---------------------------------------------------------------------------------------------
// 1. Group the source files: each key is a path without extension; posters and previews
//    attach to the video of the same name.
// ---------------------------------------------------------------------------------------------
const groups = new Map();
const group = (key) => groups.get(key) ?? groups.set(key, {}).get(key);

for (const file of walk(SRC)) {
  const ext = path.extname(file).toLowerCase();
  const rel = posix(path.relative(SRC, file)).slice(0, -ext.length);
  const key = slugify(rel);
  if (key !== rel.toLowerCase()) warn(`Renamed in the output: "${rel}" → "${key}" (use lowercase-and-dashes names).`);
  if (IMAGE.has(ext)) {
    if (/-poster$/.test(key)) group(key.replace(/-poster$/, "")).poster = file;
    else group(key).image = file;
  } else if (VIDEO.has(ext)) {
    if (/-preview$/.test(key)) group(key.replace(/-preview$/, "")).preview = file;
    else group(key).video = file;
  } else if (ext === ".heic" || ext === ".heif") {
    warn(`Skipped ${rel}${ext}: HEIC isn't supported. Export it as JPEG (highest quality).`);
  } else {
    warn(`Skipped ${rel}${ext}: unknown file type.`);
  }
}

// ---------------------------------------------------------------------------------------------
// 2. Process
// ---------------------------------------------------------------------------------------------
const written = new Set(); // output files that belong to the current manifest

function outPath(key, suffix) {
  const p = path.join(OUT, ...`${key}${suffix}`.split("/"));
  written.add(p);
  return p;
}
const url = (abs) => "/" + posix(path.relative(path.join(ROOT, "public"), abs));

async function responsive(file, key) {
  const hash = hashOf(file);
  const meta = await sharp(file, { failOn: "none" }).metadata();
  const rotated = (meta.orientation ?? 1) >= 5;
  const width = rotated ? meta.height : meta.width;
  const height = rotated ? meta.width : meta.height;
  const widths = [...new Set([...WIDTHS.filter((w) => w < width), Math.min(width, WIDTHS[WIDTHS.length - 1])])];
  if (Math.max(width, height) < 1920 && !/square/.test(key)) warn(`${key}: only ${width}×${height}px; it may look soft on large screens (aim for 1920px+ on the long side).`);

  const versions = [];
  for (const w of widths) {
    const dest = outPath(key, `-${w}.${hash}.webp`);
    if (!DRY && !fs.existsSync(dest)) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      await sharp(file, { failOn: "none" })
        .rotate() // apply the camera's orientation, then drop the tag
        .resize({ width: w, withoutEnlargement: true })
        .keepIccProfile() // keep the original colours (e.g. Display P3); strips GPS/camera data
        .webp({ quality: QUALITY, smartSubsample: true, effort: 5 })
        .toFile(dest);
    }
    versions.push({ w, url: url(dest) });
  }
  const largest = versions[versions.length - 1];
  return {
    width,
    height,
    src: largest.url,
    srcSet: versions.map((v) => `${v.url} ${v.w}w`).join(", "),
  };
}

function copyVideo(file, key, suffix) {
  const ext = path.extname(file).toLowerCase();
  const size = fs.statSync(file).size;
  if (!WEB_VIDEO.has(ext))
    warn(`${key}${suffix}${ext}: .mov files often don't play in Chrome/Firefox. Export as MP4 (H.264).`);
  const limit = suffix ? 6 : 40;
  if (size > limit * MB)
    warn(`${key}${suffix}: ${(size / MB).toFixed(0)} MB. Aim for under ${limit} MB (see MEDIA.md, "Exporting").`);
  const dest = outPath(key, `${suffix}.${hashOf(file)}${ext === ".m4v" ? ".mp4" : ext}`);
  if (!DRY && !fs.existsSync(dest)) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(file, dest);
  }
  return url(dest);
}

function probe(file) {
  if (!FFPROBE) return null;
  try {
    const out = execFileSync(
      "ffprobe",
      ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:stream_side_data=rotation", "-of", "json", file],
      { encoding: "utf8" },
    );
    const s = JSON.parse(out).streams?.[0];
    if (!s) return null;
    const rot = Math.abs(Number(s.side_data_list?.find((d) => "rotation" in d)?.rotation ?? 0));
    return rot === 90 || rot === 270 ? { width: s.height, height: s.width } : { width: s.width, height: s.height };
  } catch {
    return null;
  }
}

function extractPoster(file) {
  if (!FFMPEG) return null;
  const tmp = path.join(os.tmpdir(), `poster-${hashOf(file)}.png`);
  try {
    execFileSync("ffmpeg", ["-y", "-v", "error", "-ss", "1", "-i", file, "-frames:v", "1", tmp]);
    return tmp;
  } catch {
    return null;
  }
}

const manifest = {};
let count = 0;
for (const [key, g] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
  try {
    if (g.video) {
      const posterFile = g.poster ?? extractPoster(g.video);
      const poster = posterFile ? await responsive(posterFile, `${key}-poster`) : null;
      const dims = probe(g.video) ?? (poster && { width: poster.width, height: poster.height });
      if (!dims) {
        warn(`${key}: needs a cover image named "${path.basename(key)}-poster.jpg" (same frame size as the video).`);
        continue;
      }
      if (!g.poster && poster) warn(`${key}: no poster supplied, used the frame at 1 second.`);
      const entry = { type: "video", src: copyVideo(g.video, key, ""), width: dims.width, height: dims.height };
      if (poster) Object.assign(entry, { poster: poster.src, posterSrcSet: poster.srcSet });
      if (g.preview) entry.preview = copyVideo(g.preview, key, "-preview");
      manifest[key] = entry;
    } else if (g.image) {
      manifest[key] = { type: "image", ...(await responsive(g.image, key)) };
      if (g.preview) warn(`${key}: a preview clip was found but no main video; ignored.`);
    } else if (g.poster) {
      warn(`${key}-poster: no video called "${path.basename(key)}" next to it; ignored.`);
    } else if (g.preview) {
      warn(`${key}-preview: no main video called "${path.basename(key)}" next to it; ignored.`);
    }
    count++;
    process.stdout.write(`\r  ${count} prepared`);
  } catch (e) {
    warn(`${key}: could not be processed (${e.message}).`);
  }
}
process.stdout.write("\n");

// ---------------------------------------------------------------------------------------------
// 3. Remove outputs that no longer have a source, then write the manifest
// ---------------------------------------------------------------------------------------------
let removed = 0;
for (const file of walk(OUT)) {
  if (!written.has(file) && /\.[0-9a-f]{8}\.[a-z0-9]+$/.test(file)) {
    if (!DRY) fs.rmSync(file);
    removed++;
  }
}
if (!DRY) fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");

console.log(`\nMedia: ${Object.keys(manifest).length} ready${removed ? `, ${removed} old files removed` : ""}${DRY ? " (dry run, nothing written)" : ""}.`);
if (!FFPROBE) console.log("ffmpeg not found: videos use their poster's size, so posters must match the video frame.");
if (warnings.length) console.log("\nCheck these:\n" + warnings.map((w) => `  - ${w}`).join("\n"));
for (const key of Object.keys(manifest)) console.log(`  media("${key}", "…")`);
