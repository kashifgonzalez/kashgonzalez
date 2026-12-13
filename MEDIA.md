# Media guide: what to send, and how it goes in

Placeholders stay on the site until real files replace them. Nothing is sourced,
generated, filtered or colour-graded: photos and videos appear as you export them.

## 1. Asset checklist

### Per project (repeat for each piece of work)

| Asset | Where it appears | Shape | Size | Format | Cover image needed? |
| --- | --- | --- | --- | --- | --- |
| **Cover image**: one strong still | Homepage carousel card, Selected Work preview, project page backdrop | **Landscape 4:3** (cards are 4:3; other shapes are centre-cropped to fit) | 2400 × 1800 px or larger | JPEG, maximum quality | n/a |
| **Featured reel** | Project page (first in the gallery, plays in the full player with sound and full screen) | **9:16 vertical**, never cropped | 1080 × 1920 px | MP4 (H.264 video, AAC audio) | **Yes**: `reel-01-poster.jpg` |
| **Reel cover image** | Shown before the reel loads; also the still when a reel is used as the cover | Same as the reel (9:16) | 1080 × 1920 px | JPEG | (this is the cover) |
| **Reel preview loop** *(recommended)* | Muted loop on the homepage centre card, Work list and gallery | Same as the reel | 720 × 1280 px, 6–10 s, no sound | MP4 (H.264), under 4 MB | Uses the reel's cover |
| **Extra reels or landscape films** *(optional)* | Project gallery | 9:16 or 16:9 | 1080 × 1920 / 1920 × 1080 | MP4 (H.264) | **Yes**, one per video |
| **Photographs** | Project gallery and full-screen viewer, shown uncropped at their own shape | Any: portrait (4:5, 2:3), landscape (3:2, 16:9) | 3000 px or more on the long side (2400 minimum) | JPEG, maximum quality | n/a |

**Text for each project** (only real details; nothing will be invented):
title · destination · category (Cinematic Reel, Destination Story, Hospitality,
Photography or Experience) · one or two sentences of description (optional) ·
year (optional) · show on the homepage: yes/no · position in the order.

### About page

| Asset | Where it appears | Shape | Size | Format |
| --- | --- | --- | --- | --- |
| **Main portrait** | Full-screen About backdrop (dimmed, text on top) | Landscape 16:9 or 3:2 | 2560 px wide or larger | JPEG |
| **Square portrait** | Small square in the menu card, every page | 1:1 (or let me crop the main portrait) | 600 × 600 px or larger | JPEG |
| **Candid travel photos** *(optional)* | Slow crossfade behind the About text | Landscape 16:9 or 3:2 | 2560 px wide or larger | JPEG |
| **Behind the scenes** *(optional)* | Same crossfade | Landscape 16:9 or 3:2 | 2560 px wide or larger | JPEG |

### Services page *(optional)*

| Asset | Where it appears | Shape | Size | Format | Cover image needed? |
| --- | --- | --- | --- | --- | --- |
| One backdrop per service (4) | Full screen while a service is hovered or tapped | Landscape 16:9 | Photo: 2560 × 1440 px+. Loop: 1920 × 1080, 8–15 s, no sound, under 10 MB | JPEG or MP4 | **Yes** for loops |

A project photo or reel can be reused here; it doesn't need sending twice.

## 2. Exporting

- **Photos:** export at full resolution, JPEG quality 10–12 / 90–100%, sRGB or Display P3.
  No HEIC (iPhone users: Settings → Camera → Formats → Most Compatible, or export as JPEG).
- **Reels:** MP4, H.264, 1080 × 1920, 25/30 fps, about 6–8 Mbps, AAC audio 128–192 kbps.
  That keeps a 30-second reel around 25–30 MB. Please keep each under 40 MB.
- **Cover images for videos:** a still exported at the video's exact frame size.
- **Preview loops:** a 6–10 second muted cut of the reel, 720 × 1280, about 3 Mbps.
  If you can't make these, the full reel is used for previews (heavier, still works).

## 3. The easiest way to send everything

One folder, one sub-folder per project, named in plain lowercase with dashes:

```
kash-media/
  lisbon/
    notes.txt              ← title, destination, category, description, year, homepage yes/no
    cover.jpg
    reel-01.mp4
    reel-01-poster.jpg
    reel-01-preview.mp4    (optional)
    photo-01.jpg
    photo-02.jpg
  about/
    portrait.jpg
    portrait-square.jpg    (optional)
    candid-01.jpg          (optional)
    bts-01.jpg             (optional)
  services/                (optional)
    cinematic-ugc-video.jpg
```

Then tell me where the folder is (a path on this computer is quickest; a shared Google
Drive folder also works for photos, though big videos are slower that way). Names don't
need to be perfect: I'll tidy them, write alt text for screen readers from what's in
each shot for you to approve, and point out anything soft, oversized or in the wrong format.

## 4. How it plugs in (for whoever edits the site)

1. Originals go in `media-source/` (same layout as above, under `projects/`, `about/`,
   `services/`). They stay out of git.
2. `npm run media` makes the web versions in `public/media/`: photos as WebP at
   640 / 1080 / 1600 / 2400 / 3200 px (never upscaled, quality 82, colour profile kept,
   GPS/camera data removed), videos copied as they are, all with a fingerprint in the name.
   It lists anything to check, and prints the `media("…")` name for each file.
3. Use those names in `content/portfolio.ts`, `content/about.ts`, `content/services.ts`
   or `content/site.ts`, e.g. `media("projects/lisbon/reel-01", "Tram climbing a hill at dusk")`.
   Sizes, responsive versions, covers and previews are filled in automatically.
4. Remove `placeholder: true` from the project. Commit `public/media` and the manifest.

Don't put files in `public/media` by hand: everything there is cached for a year.

## 5. What the site does with media

- Photos: responsive sizes (each screen downloads only the width it needs), lazy loading
  off-screen, fixed boxes from the recorded size so nothing jumps while loading.
- Homepage carousel: each card is a still. The settled centre card plays its muted
  preview loop; it fades back to the still and unloads when you move on, so only one
  video downloads at a time. Nothing autoplays for visitors who ask for reduced motion or
  data saving.
- Reels: shown at their true 9:16 shape in the project gallery and player, with play/pause,
  sound, seek and full screen. Only metadata loads until someone presses play.
- Caching: fingerprinted files are cached by browsers and Vercel's CDN for a year.

## 6. Video hosting: Vercel or a dedicated service?

**Start with Vercel (no extra cost, no new service).** Files in `public/media` are served
from Vercel's CDN with fast starts and seeking. That's fine for a portfolio of roughly
10–20 well-compressed reels (a few hundred MB in total).

Watch two limits:
- **Repository size:** GitHub blocks single files over 100 MB and warns above 50 MB, and
  very large repositories slow every deploy.
- **Bandwidth:** Vercel's free plan includes a monthly data allowance (check the current
  figure on vercel.com/pricing). Preview loops keep most visits light; full reels only
  load when someone presses play.

🟡 Also worth checking: Vercel's free (Hobby) plan is meant for non-commercial use. A
business portfolio may need the Pro plan; worth confirming on Vercel's site before launch.

**Move videos to a media host later if:** reels get longer or heavier, the library passes
~500 MB, or traffic grows. Options range from storage-only services (Cloudflare R2,
Vercel Blob) to video platforms with adaptive streaming (Bunny Stream, Mux, Cloudinary).
Most have free tiers, but some cost money, so we'd agree it first. Switching is simple:
`src` already accepts full web addresses, so only the file locations change.
