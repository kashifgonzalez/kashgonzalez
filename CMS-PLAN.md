# Content management: plan (8A) and backend foundation (8B)

> **⏸ ON HOLD (16 Dec 2026).** To keep everything free and simple, new photos and videos are
> sent to us and added in code (MEDIA.md, `npm run media`), as before. The CMS code stays in
> the project but is **switched off**: no CMS settings are set, so `/admin` shows "not set up"
> and the public site never touches it. Nothing paid was activated.
>
> **Where it got to:**
> - Supabase project `kash-portfolio` (London, Free) was created in Kashif's account, with the
>   database set up and Kashif as admin.
> - Verified live: login and logout, two-step login, password recovery, and visitor
>   permissions (13/13 checks).
> - Cloudflare R2 was **not activated**: it may need a card on file, which was declined.
> - The Supabase project pauses itself after 7 days without use. It can be resumed for up to
>   1 year, or deleted.
> - The local settings are commented out in `.env.local`.
>
> **To switch it back on later:**
> 1. Resume the Supabase project.
> 2. Uncomment the two lines in `.env.local`.
> 3. Choose free media storage (R2 if it works without a card, or an alternative).
> 4. Then do Phase 8C, including deleting a file's draft copy once it's published, so it isn't
>    stored twice.

Status before the hold: **Phase 8A approved (15 Dec 2026, decisions in § 11). Phase 8B backend
foundation built and tested; see § 12.** Prices were checked on 15 Dec 2026 and change often,
so confirm before relying on them.

Quick links: [§ 12 Phase 8B report](#12-phase-8b-backend-foundation-report) ·
[§ 13 Account setup](#13-account-setup-kashif-does-this) ·
[§ 14 Account recovery](#14-account-recovery) ·
[§ 15 Export settings](#15-photo-and-video-export-settings-for-kashif) ·
[§ 16 Supabase pausing](#16-supabase-free-plan-pausing-actual-behaviour) ·
[§ 17 Hosting decision](#17-hosting-decision-pending-d8)

---

## 1. How content works today (audit)

**Content lives in code files** and is baked into the pages when the site is built:

| File | Holds |
| --- | --- |
| `content/portfolio.ts` | All 8 projects: title, category, destination, year, description, cover, featured video, videos, photos, homepage on/off, order, `placeholder` flag |
| `content/site.ts` | Name, role, contact links, **square profile photo** (menu card) |
| `content/about.ts` | About text, **full-screen portrait backdrop**, optional candid photos (empty) |
| `content/services.ts` | Services text and an optional **backdrop per service** (4) |
| `content/media-manifest.json` | Made by `npm run media`: real sizes, responsive versions, posters and preview loops for every file |
| `public/media/` | The optimised files (WebP photos at 640–3200 px, MP4 videos), cached for a year |

**How media is prepared:** originals go in `media-source/`. Running `npm run media` on a
computer then uses sharp and ffmpeg to make responsive photo sizes and posters, and
records them in the manifest. Changing anything means editing code, rebuilding and
redeploying, which is what this phase removes.

**How pages get content:**
- **Homepage carousel:** `app/page.tsx` reads `portfolio` and passes it in as a prop. The
  carousel then loads each card's still in the browser into one WebGL texture. This is why
  image hosts must allow cross-site image loading (CORS), which every option below does.
- **Work and project pages** read `projects` directly (`WorkIndex`, `ProjectView`). There are
  exactly 8 project pages, generated in advance, and unknown addresses 404.
- **About, Services and the menu card** import their content files directly.
- **SEO** (titles, sitemap, noindex for placeholders) reads the same project data.

**Reusable without modification:** `Media`, `VideoPlayer`, `MediaViewer`, `ProjectGallery`,
`ProjectStack` (the carousel already takes its items as a prop), `LetterSwap`, `Rail`, the
contact form and all styling.

**Small, invisible changes needed:** `WorkIndex`, `ProjectView`, `AboutView`, `ServicesView`
and `MenuCard` import content files directly. They'd receive the same data as a prop
instead. The data shape stays identical (`Project`, `MediaAsset`), so nothing on screen changes.

## 2. Inventory of editable media

| # | Slot | Where it shows | Shape | Type | Today |
| --- | --- | --- | --- | --- | --- |
| 1 | Profile photo | Menu card (every page) | Square | Photo | Real |
| 2 | About backdrop | About, full screen | 16:9 | Photo | Real |
| 3 | About candid photos (0–n) | About, slow crossfade | 16:9 | Photo | Empty |
| 4–7 | Service backdrops (one per service) | Services, full screen on hover/tap | 16:9 | Photo or muted loop | Empty |
| 8 | Project cover (per project) | Homepage card, Work preview, project backdrop | Any | Photo, or video poster | Placeholder ×8 |
| 9 | Featured video (per project) | Opens first in the gallery; carousel loop | 9:16 or 16:9 | Video + cover image | Placeholder |
| 10 | Other videos (per project) | Project gallery | 9:16 / 16:9 | Video + cover image | Placeholder |
| 11 | Photos (per project) | Project gallery | 3:2, 4:5 … | Photo | Placeholder |
| 12 | Preview loop (per video, optional) | Carousel centre card, Work list | Same as video | Short light video | None |
| 13 | Social sharing image | Link previews | 1200×630 | Photo | Interim card |

Out of scope for the dashboard (stay in code, to protect the design): the favicon, page
wording, menu, layout, colours and fonts. **Decision D9** below confirms this.

## 3. Recommended architecture

```
Kashif's phone/computer
   │  /admin (inside the existing site)
   ▼
Next.js on Vercel ──► Supabase (free): login + database (projects, slots, order, status)
   │   uploads go straight from the browser to media storage (signed, time-limited links)
   ▼
Media storage: Cloudflare R2 (free tier, no bandwidth fees)
   └─ optional: Bunny Stream for video (≈ $1/month) — automatic compression
```

**Why this split**
- **Supabase is a good fit for login and data, but not for serving media on the free plan.**
  Its free tier includes 1 GB of files, 5 GB of bandwidth a month and a 50 MB upload limit
  per file. Resizing photos on the fly is a paid feature. A few hundred reel plays a month
  would exhaust the bandwidth. The fix is Pro at $25/month, which is the cost we want to avoid.
- **Cloudflare R2 serves photos and videos with no bandwidth charges.** It includes 10 GB of
  storage free, then $0.015 per GB a month. A busy month costs the same as a quiet one.
- **Photos are resized in Kashif's browser while uploading.** This makes the same responsive
  sizes as today, with no paid image service. The real width and height are recorded, so
  nothing jumps while loading.
- **The public site doesn't call Supabase when people visit.** Pages stay pre-built and
  cached exactly as now. When Kashif presses **Publish**, the site rebuilds only the
  affected pages in the background, within seconds and with no redeploy. Next.js 16 calls
  this `revalidateTag`/`updateTag`.

**Simpler alternatives considered**

| Option | Verdict |
| --- | --- |
| **Supabase for everything, including media** | Simplest to build, one account. But video traffic would quickly exceed the free 5 GB a month, and the 50 MB cap blocks longer reels. OK only for photos at low traffic. |
| **Git-based CMS** (Decap, Tina, Keystatic) | Every save commits to GitHub and redeploys (1–2 min). Videos would bloat the repository, and GitHub refuses files over 100 MB. Not suitable for a video portfolio. |
| **No database:** one password in settings + a content file in R2 | Fewest moving parts. But a forgotten password needs someone with Vercel access, and there's no two-step login. Supabase's tested login is safer. |
| **Hosted CMS** (Sanity, Contentful) | Polished, but a separate complex editor outside the site, and media bandwidth limits apply. More than Kashif needs. |
| **Vercel Blob** | Free tier is about 1 GB storage and 10 GB transfer, and access stops if exceeded. Too small for video. |

## 4. Video: storage, compression, playback, bandwidth

Phones record large files, often HEVC (H.265) `.mov`, which some browsers (Chrome on Windows,
Firefox) can't play. The site needs H.264 MP4, plus a light preview loop and a cover image.

| Option | How Kashif uploads | Cost | Notes |
| --- | --- | --- | --- |
| **V1: R2 only (free)** | Exports from his editing app with set settings (1080×1920, H.264 MP4, ~6–8 Mbps, ≤ 60 s, giving about 30–60 MB). The dashboard checks shape, length and size, and explains any problem in plain words. | £0 | He picks a cover frame with a slider in the dashboard. No separate preview loop, so the carousel plays the reel itself, muted: heavier on mobile data. |
| **V2: Bunny Stream (recommended for video)** | Uploads the original straight from his phone: any size or format, 4K included. | About $1/month minimum; storage ~$0.01/GB, delivery ~$0.005–0.01/GB, standard encoding free | Compresses automatically into several sizes. Light versions feed the carousel loop and full quality feeds the player. Covers are made automatically. Uses plain MP4 files, so the existing players work unchanged. |

**Recommendation: V2** if a ~$1/month bill is acceptable. It removes the only technical step
Kashif would otherwise need to learn, and visitors get lighter files. Otherwise V1 works at no
cost. Photos stay on R2 either way.

Playback is unchanged: still frames first, one muted preview at a time, and full reels only
load on Play.

## 5. Keeping performance and SEO

- Pages stay pre-built and cached, and are rebuilt only on Publish. Visitors get the same
  speed as today, and Lighthouse should stay where it is (to be re-measured).
- Metadata, sitemap and structured data read the same data source, so new projects get
  titles and descriptions and join the sitemap automatically once published. Placeholders,
  drafts and hidden items stay out of search, as now.
- Every upload records its width and height, so there's no layout shift. The dashboard asks
  for a short description of each photo or video (alt text), which helps accessibility and SEO.
- The admin code loads only on `/admin`, so visitors never download it. `/admin` is noindex
  and blocked in robots.txt.
- Project pages switch from "exactly these 8" to "any published project", built when first
  visited and then cached. Unpublished or deleted addresses still return 404.
- **Safety net:** if the database can't be reached when rebuilding a page, the site keeps
  serving the last good version. The current content files stay as the starting data.

## 6. Login, permissions and privacy

- **Login:** Supabase email + password, with optional two-step codes from an authenticator
  app (free). Password reset by email. Public sign-up is switched off, so only accounts
  listed as admins can do anything.
- **Permissions are enforced in two places:**
  1. the site's server checks the login before showing `/admin` or doing anything
  2. database rules (Supabase row-level security) allow:
     - visitors: read **published** items only
     - admins: read and write everything
- **Secret keys stay on the server.** The Supabase service key and R2 keys live only in
  Vercel's environment settings, never in browser code. Uploads use links that work for
  one file for a few minutes and only for a logged-in admin. File type and size are checked.
- **Drafts stay private:** visitors' pages only ever read published data.
  - **Preview:** Kashif's own browser shows drafts on the real pages using Next.js Draft
    Mode, which is turned on only after his login is verified.
  - **Draft media is genuinely private (D6, as approved):** uploads go to a private R2 bucket
    that nobody can read without a signature. Admins see drafts through links that are signed
    for one file and expire after 5 minutes. On Publish, the file is copied to the public
    bucket; only then does it have a public address.
- **Hiding without deleting:** every item has a status (Draft, Published or Hidden). Removing
  an item moves it to Trash, which can be restored for 30 days and is then emptied.
  Permanent deletion is only ever a deliberate step from Trash.

## 7. Proposed database (Supabase Postgres)

```
projects        id, slug (unique), title, category, location, year, description,
                status (draft | published | hidden), on_homepage (bool),
                sort_order, cover_media_id, featured_video_id,
                created_at, updated_at, deleted_at (Trash)

project_media   id, project_id, media_id, kind (photo | video), sort_order

media           id, kind (image | video), storage ('r2' | 'bunny'), url,
                width, height, srcset (photo sizes), poster_url, poster_srcset,
                preview_url, duration_s, size_bytes, alt, created_at, deleted_at

slots           key (profile_photo | about_backdrop | service_backdrop_1..4 | share_image),
                media_id, focus (e.g. "62% 40%"), updated_at
                + about_candid: an ordered list held in a small join table like project_media

admins          user_id (Supabase login id)
```

Categories stay the fixed list the design uses (Cinematic Reel, Destination Story,
Hospitality, Photography, Experience), shown as a dropdown.

A small server-side "content loader" turns these rows into exactly the `Project` /
`MediaAsset` objects the site already uses, so the components don't change.

## 8. Dashboard layout (mobile first)

```
┌ KASH · ADMIN ─────────────── [Preview] [Publish 3 changes] ┐
│                                                            │
│  Homepage │ Projects │ Services │ About │ Media            │  ← bottom bar on phones
└────────────────────────────────────────────────────────────┘
```

- **Homepage:** the carousel order as a list of cards with thumbnails. Each card has a
  Show/Hide switch and ↑ ↓ buttons (easier than dragging on a phone).
- **Projects:** a list with status badges (Draft, Published, Hidden) and **+ New project**.
  Opening a project shows:
  - title, category (dropdown), location, year, short description
  - **Cover** slot: shows the current image, with Replace and Remove
  - **Featured video** slot: the video plus a cover-frame picker
  - **Gallery:** a grid of tiles with + Add, Replace, Remove and ↑ ↓
  - Status: Draft, Publish or Hide; Move to Trash
- **Services:** four labelled backdrop slots, one per service, each showing the current image
  with Replace and Remove.
- **About:** profile photo (square, with a crop preview), the full-screen backdrop (with a
  "keep this part in view" focus point) and candid photos.
- **Media library:** everything uploaded, with "Used in …" labels. Replacing a file updates it
  everywhere. Also holds Trash and Restore.

Every slot shows its expected shape, for example "Vertical 9:16 video". Uploading shows
progress, then a description field ("What's in the shot?"). Changes stay as drafts until
**Publish**, and the top bar always shows how many changes are waiting. The dashboard has
its own plain, simple styling; it can't change the public design.

## 9. Storage, bandwidth and costs

**Storage at launch:** about 0.7 GB.
- About 60 photos with responsive versions: ~100 MB.
- About 20 reels at 30–40 MB each, plus covers and previews: ~0.6 GB.
- It grows by roughly 0.3 GB per 10 new reels.

**Monthly bandwidth (estimates):**

| Visits / month | Photos | Video (previews + 30% watch a reel) | Total |
| --- | --- | --- | --- |
| 1,000 | ~2.5 GB | ~10 GB | **~12 GB** |
| 5,000 | ~12 GB | ~50 GB | **~60 GB** |
| 20,000 | ~50 GB | ~200 GB | **~250 GB** |

**Monthly cost:**

| Service | Role | 1k visits | 5k visits | 20k visits |
| --- | --- | --- | --- | --- |
| Supabase Free | Login + database | £0 | £0 | £0 |
| Cloudflare R2 | Photos (+ videos with V1) | £0 | £0 | ~£0 (storage stays under 10 GB) |
| Bunny Stream (V2 only) | Video | ~$1 (minimum) | ~$1 | ~$1–2.50 |
| Vercel | Website hosting | see note | see note | see note |
| **Total for content management** |  | **£0 (V1) / ~$1 (V2)** | **£0 / ~$1** | **£0 / ~$2.50** |

Free-tier limits to know:
- **Supabase Free pauses a project after 7 days of low activity.** The public site keeps
  working (pages are cached), but `/admin` login stops until it's resumed with one click in
  the Supabase dashboard. Per your instruction there is **no** automated keep-awake; the real
  behaviour and recovery steps are in § 16.
- **Supabase Free:** 500 MB database (ample for text), 2 projects, 50 MB uploads. Media won't
  be stored there, so these limits don't bite.
- **R2:** needs a Cloudflare account. Production media is served from a subdomain such as
  `media.yourdomain.com`, which means the domain's DNS must be on Cloudflare (free plan).
  Simplest is to buy the domain through Cloudflare, at cost. Until then, testing can use
  Cloudflare's temporary address, which is rate-limited.
- **Vercel Hobby is for non-commercial use only.** A business portfolio may need Vercel Pro
  (about $20/month) whether or not we build the CMS. This is the biggest likely cost, so it's
  worth confirming before launch.
- Future costs only rise with heavy growth. For example, Bunny delivery at about
  $0.005–0.01 per GB would make 1 TB a month cost about $5–10.

## 10. Phased implementation

| Phase | Delivers | Kashif can… |
| --- | --- | --- |
| **8B: Foundations** | Supabase project (schema, security rules, admin login); R2 bucket and secure uploads; content loader with fallback to the current files; Publish rebuilds pages; current content copied in. The public site must look and score exactly the same (measured). | log in |
| **8C: Projects + Homepage** | Create, edit, hide and trash projects; cover, featured video and gallery uploads (photo resizing, video checks, cover-frame picker); homepage show/hide and order; Preview and Publish. | run his portfolio |
| **8D: About, Services, Media library** | Profile, backdrop and service slots; candid photos; library with "used in", replace-everywhere, Trash and Restore. Bunny Stream if chosen. | manage every image |
| **8E: Polish + handover** | Phone testing, security review, Lighthouse and accessibility re-check, a one-page "how to" guide for Kashif, PRELAUNCH.md update. | work independently |

Each phase ends with your review, as before.

## 11. Decisions (approved 15 Dec 2026)

| # | Decision | Outcome |
| --- | --- | --- |
| D1 | **Supabase** for login + database | ✅ Approved |
| D2 | **Cloudflare R2** for media storage and delivery | ✅ Approved |
| D3 | **Video handling** | ✅ Start with the free option (V1: export settings, § 15). Bunny Stream can be added later without rebuilding: media rows carry a `storage` source and the site only ever sees plain file addresses. |
| D4 | **Domain on Cloudflare DNS** | ✅ Approved, once the final domain is chosen |
| D5 | **Dependencies** | ✅ Essential only. Added exactly three: `@supabase/supabase-js`, `@supabase/ssr`, `aws4fetch` |
| D6 | **Draft media** | ✅ Changed from the proposal: drafts are **genuinely private** (private bucket + 5-minute signed preview links), not unlisted public addresses |
| D7 | **Accounts** owned by Kashif | ✅ Approved. Setup steps in § 13; I never create accounts or handle keys |
| D8 | **Vercel plan** | ⏳ Pending. Requirements and alternatives in § 17 |
| D9 | **Page wording and design stay in code**; the CMS manages media and projects only | ✅ Approved |
| D10 | **Two-step login** for admins | ✅ Approved, and enforced (not optional) |

**Risks:**
- Phones uploading big videos over mobile data. Mitigated by upload progress and resume,
  plus V2 accepting originals.
- HEIC photos on desktop browsers. iPhones convert them to JPEG when uploading; elsewhere the
  dashboard shows a clear message.
- Two extra services to keep track of. Mitigated by a handover guide and alerts.
- Free-tier terms can change. Mitigated by keeping media in plain files that are easy to move.

---

## 12. Phase 8B: backend foundation report

Three levels, kept apart on purpose:
- **Implemented:** the code is written and builds.
- **Configured:** set up in a live external account.
- **Tested:** checked, with how.

### Implemented

| Area | What | Where |
| --- | --- | --- |
| Login | `/admin/login` (email + password), "Forgot password", reset link landing and new-password page, logout | `app/admin/…`, `app/admin/actions.ts` |
| Two-step login | Required for every admin. A listed admin without an authenticator is sent to `/admin/security` to set one up (QR code + typed key) and can reach nothing else | `app/admin/security`, `lib/auth/admin.ts` |
| Access control, server | Every admin page, action and API route checks: (1) real Supabase session (verified with Supabase, not just the cookie), (2) listed in `admins`, (3) two-step done (`aal2`). Fails closed if Supabase can't be reached | `lib/auth/admin.ts` |
| Access control, edge | `proxy.ts` refreshes the login cookie and redirects signed-out visitors. It runs **only** on `/admin` and `/api/admin`, so the public site never passes through it | `proxy.ts` |
| Access control, database | Row-level security: visitors and non-admins can't read or change any working table; only two-step-verified admins can. Visitors can read published snapshots only | `supabase/migrations/…_cms_foundation.sql` |
| No public sign-up | Admins are added only by the project owner in Supabase's SQL editor; the site has no sign-up page and no way to add admins | migration + § 13 |
| Database schema | `projects`, `project_media` (ordered gallery), `media`, `slots` + `slot_items` (profile, About, services, share image, candid photos), `publications` (published snapshots), `admins`; statuses draft / published / hidden; Trash via `deleted_at`; fixed category list | migration |
| Drafts never public | The public site can only read `publications`, written by Publish. Editing a live project changes nothing publicly until it's published again | migration, `lib/cms/publish.ts` |
| Uploads | Signed one-file upload links (10 minutes, locked to the declared file type) after type/size checks; file goes **browser → R2 directly**, never through Vercel; afterwards the real size and type are read back from storage and bad files deleted | `app/api/admin/uploads/…`, `lib/cms/r2.ts`, `lib/cms/media-rules.ts` |
| Upload progress | Browser helper reporting progress 0–100% (for the 8C uploader) | `lib/cms/upload-client.ts` |
| Unique file names | `drafts/<year>/<month>/<random UUID>.<ext>`; never reused, so nothing can be overwritten by accident | `lib/cms/r2.ts` + database check |
| Private drafts, previews | Private bucket; admins get 5-minute signed preview links | `app/api/admin/media/preview` |
| Published media | Copied server-side to the public bucket as `m/<uuid>.<ext>`, served with year-long immutable caching | `lib/cms/r2.ts` |
| Publishing without redeploy | Publish / unpublish endpoint writes the snapshot, then refreshes only that project's page and the project lists (`revalidateTag`) | `app/api/admin/publish`, `lib/cms/publish.ts` |
| Content loader + fallback | Returns the same `Project` objects the site uses today. Off by default (local files). With `CMS_CONTENT=on` it reads published snapshots, cached and tagged; if Supabase is down or paused it keeps the last good copy, else falls back to the local files | `lib/cms/content.ts` |
| Admin shell | Monochrome, responsive dashboard with section names (inactive until 8C), status of each service, account links | `app/admin/page.tsx` |
| Search engines | `/admin` is noindex and never cached; after launch `robots.txt` also disallows `/admin` | `app/admin/layout.tsx`, `app/robots.ts` |
| Settings | Documented in `.env.example`. All server-only; none are `NEXT_PUBLIC_` | `lib/cms/env.ts` |

**Deliberately not done yet:** the public pages still read the local files; they switch to
the loader in 8C, once there is published content to compare against. The existing 8
projects are not copied into the database yet (also 8C).

### Configured

**Nothing external yet.** No Supabase project, Cloudflare account, bucket or Vercel setting
exists; these need Kashif's accounts (§ 13). With no settings, the site runs exactly as before
and `/admin` shows "Admin not set up yet".

### Tested (15 Dec 2026)

| Test | How | Result |
| --- | --- | --- |
| Production build | `next build` | ✅ Passes. Public pages still pre-built (static); only admin routes run on the server |
| Public pages unchanged | Built with and without the 8B code and compared the HTML of every public page | ✅ Visible markup identical on all pages. Each page's scripts grew by 137 bytes (0.02%: the list of app routes) |
| No admin code on public pages | Scanned every script the public pages load | ✅ No Supabase, R2 or admin code |
| No exposed credentials | Scanned all browser files for key names and secret values; checked git for env files | ✅ None. Even the admin pages ship no Supabase code to the browser |
| Database permissions | Ran the real migration in a local Postgres engine (PGlite) with stand-ins for Supabase's roles and auth functions, then tried reads/writes as visitor, other account, admin without two-step, admin with two-step: 48 checks | ✅ 48/48. ⚠️ A simulation, not the live Supabase project |
| Unauthorised access (CMS off) | Production server, probing every admin page and API | ✅ Pages redirect to login ("not set up"); APIs refuse (403 cross-site / 503 not configured) |
| Unauthorised access (CMS on) | Production server with Supabase settings pointing at an unreachable address, signed out and with a **forged login cookie** | ✅ Pages redirect to login; APIs answer 401; forged cookie refused (fails closed) |
| Cross-site requests | POSTs with no Origin or another site's Origin | ✅ 403 |
| Open redirects | `next=` values such as `//evil.example`, `https://…`, `/admin/../x` | ✅ All forced back to `/admin` |
| Upload rules | Types, size limits, HEIC/MOV hints, SVG/HTML refused, empty files | ✅ 11/11 |
| Upload link | Signature includes the file type; 10-minute expiry; no secret in the link | ✅ |
| Admin screens | Login, error message, forgot password on desktop and phone | ✅ Looked right |

**Not tested yet (needs live accounts):**
- Real login, two-step setup and codes, the password-reset email.
- Permissions on the live Supabase project.
- R2 uploads, CORS, previews and the copy on Publish.
- Page refresh after Publish on Vercel.
- Lighthouse (not re-run; the public HTML is identical, so no change is expected).

### Outstanding (Phase 8C onwards)
- Project and homepage editors, the photo uploader (resizing in the browser and responsive
  sizes), video checks and cover-frame picker.
- Switch the public pages to the loader, with project pages for any published project.
- Draft preview on the real pages (Draft Mode).
- Import the current 8 projects.
- Backup authenticator UI, Trash emptying, resumable uploads for very large files.

## 13. Account setup (Kashif does this)

Do these in order, in Kashif's own name. **Never paste keys or passwords into a chat, an email,
or a file in the project.** They go only into Vercel's settings and, for local testing,
`.env.local`, which git ignores.

### A. Supabase (login + database): free
1. Sign up at supabase.com with Kashif's email. Turn on two-step login for the Supabase account
   itself (Account → Security).
2. **New project:**
   - Name `kash-portfolio`, region **London (eu-west-2)**, Free plan.
   - Save the database password in a password manager.
   - **Billing:** the Free plan has no charges. If it asks for a card or suggests an add-on,
     stop and check with me first.
3. **Authentication → Sign In / Providers:**
   - Email: on.
   - **"Allow new users to sign up": OFF.**
4. **Authentication → Multi-Factor:** make sure **TOTP (app authenticator)** is enabled. It's
   free and on by default.
5. **Authentication → URL Configuration:**
   - Site URL: the live address (for now, the Vercel address).
   - Redirect URLs: add `https://<your-domain>/admin/auth/confirm` and
     `http://localhost:3123/admin/auth/confirm`.
6. **Authentication → Emails → Reset password:** set the link to
   `{{ .SiteURL }}/admin/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/admin/reset`.
   Supabase's built-in email sender is limited to a few emails an hour, which is enough for
   one admin.
7. **SQL Editor:** paste the whole of `supabase/migrations/20261215000000_cms_foundation.sql`
   and press Run.
8. **Authentication → Users → Add user → Create new user:** Kashif's email, a strong password,
   "Auto confirm" ticked.
9. **SQL Editor:** make that account an admin (replace the email):
   ```sql
   insert into public.admins (user_id, note)
   select id, 'Kashif' from auth.users where email = 'kashif@example.com';
   ```
10. **Project Settings → API Keys:**
    - Copy the **Project URL** and the **publishable key** (`sb_publishable_…`).
    - The **secret key is not needed.** Don't copy it anywhere.

### B. Cloudflare R2 (media): free allowance, pay-as-you-go above it
1. Create a Cloudflare account and turn on two-step login.
2. **R2 → Get started.**
   - Cloudflare adds R2 as a pay-as-you-go subscription with a free monthly allowance:
     10 GB storage, 1 million uploads and 10 million reads. Downloads are always free.
   - It may ask for a payment method even though normal use stays inside the free allowance.
   - **⚠️ This needs your approval before Kashif adds a card.**
   - Storage above 10 GB costs $0.015/GB a month, or $0.0185 for new subscriptions from
     1 Jan 2027.
3. **Create two buckets:**
   - `kash-media-private`: leave public access **off**.
   - `kash-media-public`.
4. **Public bucket → Settings → Custom Domains:** add `media.<your-domain>`. This needs the
   domain on Cloudflare (D4).
   - Until then, the bucket's `r2.dev` address works for testing only. Cloudflare rate-limits
     it and says it isn't for production.
5. **CORS** (bucket → Settings → CORS policy → JSON). Replace the domain in both.
   - On `kash-media-private`, which receives uploads straight from the browser:
     ```json
     [{"AllowedOrigins":["https://<your-domain>","http://localhost:3123"],
       "AllowedMethods":["PUT","GET","HEAD"],"AllowedHeaders":["Content-Type"],
       "ExposeHeaders":["ETag"],"MaxAgeSeconds":3600}]
     ```
   - On `kash-media-public`, which the carousel draws into WebGL and so needs cross-site
     reads:
     ```json
     [{"AllowedOrigins":["https://<your-domain>","http://localhost:3123"],
       "AllowedMethods":["GET","HEAD"],"MaxAgeSeconds":86400}]
     ```
6. **R2 → Manage API tokens → Create token:**
   - Permission **Object Read & Write**, limited to **those two buckets only**.
   - Copy the Access Key ID, the Secret Access Key and the Account ID. Cloudflare shows the
     secret only once.

### C. Where the credentials go
**Vercel → Project → Settings → Environment Variables.** Tick Production and Preview, and mark
each one **Sensitive**.

| Name | Value |
| --- | --- |
| `SUPABASE_URL` | Supabase Project URL |
| `SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` |
| `R2_ACCOUNT_ID` | Cloudflare account ID |
| `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | from the R2 token |
| `R2_PRIVATE_BUCKET` / `R2_PUBLIC_BUCKET` | `kash-media-private` / `kash-media-public` |
| `R2_PUBLIC_BASE_URL` | `https://media.<your-domain>` |
| `CMS_CONTENT` | leave unset until 8C |

- For local testing, put the same lines in `.env.local`, which is git-ignored.
- None of these may ever start with `NEXT_PUBLIC_`.
- Redeploy after adding them.

### D. First login and handover check
1. Open `/admin/login` and log in.
2. Scan the QR code with an authenticator app and enter the code.
3. **Save the "Can't scan? Type this key" text in the password manager.** It's the backup if
   the phone is lost.
4. The dashboard's Status should show Supabase, two-step login and R2 as **Ready**.
5. Tell me, and I'll run the live tests listed under "Not tested yet" in § 12.

## 14. Account recovery

- **Forgot password:** *Forgot password* on the login page sends a one-time link. It expires
  after an hour. The two-step code is still needed afterwards.
- **Lost phone with the authenticator:**
  - If the setup key was saved (§ 13 D), add it to a new phone's authenticator app.
  - Otherwise, the Supabase project owner runs this in the SQL Editor:
    ```sql
    delete from auth.mfa_factors
    where user_id = (select id from auth.users where email = 'kashif@example.com');
    ```
    At the next login, two-step setup starts again.
  - ⚠️ Not yet tried on a live project. Supabase's docs don't describe a dashboard button for
    this; I'll confirm it during the live tests.
- **Remove someone's admin access:** `delete from public.admins where user_id = (…);` They
  lose access at their next request, even if still logged in.
- **Lost access to the Supabase or Cloudflare account itself:** use that service's own
  recovery codes, saved when two-step login was turned on for the account.

## 15. Photo and video export settings for Kashif

The free video option (D3, V1) relies on these. The uploader in 8C checks them and explains
any problem in plain words.

**Videos (reels and films)**

| Setting | Use |
| --- | --- |
| Format | **MP4, H.264** (often labelled "Most compatible"). Not HEVC/H.265, and not .mov. |
| Size | Vertical **1080 × 1920**, or landscape **1920 × 1080** |
| Frame rate | Same as filmed: 25 or 30 fps (24 for cinematic) |
| Quality / bitrate | About **8 Mbps** (CapCut: 1080p, "Recommended"). A 60-second reel ≈ 60 MB |
| HDR | **Off** (SDR). HDR or Dolby Vision looks washed out in many browsers |
| Audio | AAC, 128–192 kbps. Reels autoplay muted; sound plays when opened |
| Length | Ideally 60 seconds or less. Upload limit 500 MB |
| "Optimise for web" / "fast start" | On, if the app offers it: playback starts before the whole file downloads |

- **iPhone camera:** Settings → Camera → Formats → **Most Compatible** records H.264 and JPEG
  directly.
- **CapCut, Premiere Rush or other editing apps:** export at 1080p, 30 fps, with HDR off.

**Photos**
- **JPEG, best quality**, in sRGB. Any size is fine: the uploader makes the web sizes.
- iPhone HEIC photos need converting to JPEG first:
  - Photos app → Share → Options → "Most Compatible", or
  - set the camera to Most Compatible as above.
- Upload limit 25 MB per photo.
- Avoid heavy filters with crushed blacks: the site's dark design shows banding.

## 16. Supabase Free plan pausing: actual behaviour

Based on Supabase's documentation, read 15 Dec 2026.
- **When:** Supabase pauses Free projects that show low activity over 7 days. It emails a
  warning first.
- **What counts as activity:** real use of the database or API. Visitors to the website **don't
  count**, because public pages are pre-built and cached and don't contact Supabase.
  Kashif logging in and editing does count.
- **While paused:**
  - Supabase answers every request with **HTTP 540 "project paused"**.
  - The public website keeps working normally:
    - with `CMS_CONTENT` off, it doesn't use Supabase at all;
    - with it on, cached pages keep being served, and anything not yet cached falls back to the
      local content files.
  - `/admin` shows "The login service didn't respond…".
  - Nobody can log in, publish or upload until the project is resumed.
- **Recovery:**
  1. Log in to supabase.com.
  2. Open the project and click **Resume project**. Data and settings come back;
     Supabase doesn't state how long this takes.
- **Limit:** a paused project can be resumed from the dashboard for up to **1 year**. After
  that its backup can be downloaded and moved into a new project.
- **No keep-awake:** as you instructed, there's no automated activity to prevent pausing.
- **If pausing becomes a nuisance:** Supabase Pro (from $25/month) is never paused for
  inactivity. That's your call; nothing paid is switched on.

## 17. Hosting decision (pending, D8)

- **The requirement:** Vercel's Terms (section 4, updated 19 Oct 2026) limit the free Hobby
  plan to use that is "personal or non-commercial". Vercel doesn't define "commercial" in the
  pages I read.
- **Why it matters here:** this site promotes Kashif's paid content-creation services, so it
  very likely counts as commercial.
- **Options:**

| Option | Cost | Notes |
| --- | --- | --- |
| **Vercel Pro** | $20/month (one seat, includes $20 of usage) | No code changes. Everything built so far, including publish-without-redeploy, works as tested |
| **Vercel Hobby** | £0 | Only if Vercel confirms the site qualifies as non-commercial. Ask their support in writing |
| **Cloudflare (Workers, via the OpenNext adapter)** | Free tier; check its terms | Same account as R2 and the domain. Needs an adapter, plus extra setup for publish-without-redeploy (page refreshes after Publish). Would need its own build-and-test phase |
| **Netlify** | Free tier; check its terms | Runs Next.js with its own adapter. Same caveat about re-testing |

**Recommendation:** decide before launch. Vercel Pro is the no-risk route. Moving to Cloudflare
later is possible, but it's a separate piece of work and needs testing.
