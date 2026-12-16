# Prelaunch checklist

Everything that must be finished or checked before the site goes public. Tick each box when done
and note the device, browser version and date.

**Status (16 Dec 2026):** the site is built and ready to deploy. It's kept out of search
engines, and it isn't deployed yet. The content manager is **on hold and switched off**
(CMS-PLAN.md, top): media is added in code as before. What's left needs the real media, your
approvals, the domain, or accounts only you can create.

## ✅ Completed (no input needed)

- [x] Performance, mobile and accessibility refinements (Phase 7B).
- [x] Mobile menu links have 24px+ tap areas; desktop menu unchanged (Phase 7C).
- [x] Work filters have 24px+ tap areas on touch screens (Phase 7B close-out).
- [x] Page titles and descriptions for Home, Work, Services, About and Contact (`content/seo.ts`).
- [x] Project pages build their title and description from their real details only.
- [x] Social preview tags: title, description, image (1200 × 630), canonical URL, site name,
  `en_GB` locale and large-image card. The image is currently an interim typographic card.
- [x] Canonical URLs, sitemap (`/sitemap.xml`) and robots.txt, all driven by one `SITE_URL` setting.
- [x] Structured data (Person + WebSite) with real details only: name, role, UK, email, Instagram.
- [x] **Kept out of search engines until launch:** noindex on every page, robots.txt blocks all
  crawlers, and an `X-Robots-Tag` header. Turned on with `SITE_INDEXING=on`; tested both ways.
- [x] Placeholder projects are noindex and left out of the sitemap, even after launch.
- [x] Proper 404 page in the site's style. Unknown addresses and projects return a real 404.
- [x] Favicon: concept C (two-tone KG) approved and live. Browser tab, bookmark, iPhone and
  Android home-screen icons are all made by `npm run icons`.
- [x] Contact form, server side: validation, spam trap, cross-site and oversized requests
  refused, line breaks blocked in one-line fields, double-submit guard.
- [x] Vercel readiness:
  - The production build passes, and every page loads by direct address.
  - Static files resolve, file-name case is checked for Linux, and there are no hard-coded addresses.
  - No secrets are in the code, environment variables are documented (README + `.env.example`),
    and the Node.js version is pinned.
- [x] **Content manager backend foundation (Phase 8B):**
  - Admin login with two-step codes, password reset and logout.
  - Server-side admin checks and database security rules.
  - Private draft uploads straight to storage, and publish without redeploy.
  - Content loader that falls back to the local files.
  - Tested locally: production build, public pages unchanged, unauthorised access refused,
    48 database permission checks, no exposed credentials. Details: CMS-PLAN.md § 12.

## 🟡 Needs your decision or approval

- [ ] **Hosting plan (D8):** Vercel Hobby is for personal or non-commercial use only. Choose
  Vercel Pro (~$20/month) or an alternative before launch (CMS-PLAN.md § 17).

- [ ] **Social sharing image:** approve the interim card (`public/social/share-1200x630.jpg`) or
  supply a final 1200 × 630 image with the same name.
- [ ] **Name in search results:** search and previews use "Kashif Gonzalez"; the site itself shows
  "Kash Gonzalez". Structured data links the two. Confirm this split is what you want.
- [ ] **Privacy notice for the enquiry form:** approve wording for a one-line notice under the form
  and a short privacy note. What it should cover is in README → Privacy notice.
- [ ] **Rate limiting:** confirm launching with the current protections (README → Spam and abuse
  protection), or choose a Vercel Firewall rule or Upstash before public submissions.
- [ ] **Menu open sound:** revisit the subtle knock on menu open (currently on, volume 0.45 in
  `components/work/config.ts`; set `menuVolume: 0` to switch it off).

## 🔵 Outstanding tasks

### Content and media (needs the real files)
- [ ] **Video size:** videos live inside the project, which goes to GitHub and Vercel.
  - Keep reels compressed (CMS-PLAN.md § 15).
  - No single file over 100 MB, since GitHub refuses those.
  - Check the total media size against Vercel's deployment limits before launch.
- [ ] Integrate Kashif's actual travel reels and photography (MEDIA.md, `npm run media`).
- [ ] Replace remaining placeholders and remove `placeholder: true` from each finished project.
  Finished projects then join the sitemap and become indexable automatically.
- [ ] Verify the hidden image slot on the Work page (`components/work/WorkIndex.tsx`, preview `<img>`):
  hover previews show the real photos and no broken-image box ever appears. Only then decide
  whether to mark the design checker's warning as an approved exception.
- [ ] Verify text contrast against the actual imagery: menu card, page titles, Work list,
  project info, About backdrop and the Services backdrops. Text must stay readable over the
  brightest parts of each photo.
- [ ] Add real descriptions and alt text for each project, describing what's actually in the
  shot. Project pages use these for their search descriptions.

### Domain, email and deployment (needs your accounts)
- [ ] Confirm the final domain, then set `SITE_URL` in Vercel and redeploy.
- [ ] Configure Resend: create the account with kashifgonzalez@gmail.com, add the API key in
  Vercel, then verify the domain and set `CONTACT_FROM_EMAIL` (README → Contact form).
- [ ] Review contact form spam protection and privacy requirements (decisions above).
- [ ] **Test actual email delivery:**
  - Send a real enquiry from the live site and confirm it arrives (not in spam).
  - Confirm Reply goes to the sender.
  - Confirm Resend shows it as *Delivered*.
  - Not done until this passes.
- [ ] Deploy to Vercel (README → Deploying to Vercel). Only after your go-ahead.

### Content manager: on hold
- [x] Supabase set up and verified live: login, two-step login, password recovery, and visitor
  permissions.
- [ ] Not needed while media is added in code. Revisit if Kashif wants to post on his own, or
  if the video files make the project too large (see "Video size" above).
- [ ] If it stays unused, delete the Supabase project, or let it pause by itself.

### Testing (on the deployed site, with final media)
- [ ] Test Safari, Firefox, Edge, iOS and Android (table and checks below).
- [ ] Repeat Lighthouse with the final media (targets below).
- [ ] Verify metadata and social sharing previews on the live address:
  - LinkedIn Post Inspector, Facebook Sharing Debugger, WhatsApp, Instagram DM and iMessage.
  - Each should show the title, description and image.
  - Previews only work on the public address, not localhost.
- [ ] Final pass: every link returns 200, no console errors, and the build has no warnings.

### Launch
- [ ] Enable search engine indexing once the site is complete: set `SITE_INDEXING=on` and redeploy.
  - Then check `/robots.txt` shows `Allow: /` and the sitemap.
  - Then check a page's source shows `index, follow`.
- [ ] Add the site to Google Search Console and submit `/sitemap.xml`.

---

## Browser and device checks

Test every browser below on the deployed production site. These couldn't be automated during
Phase 7B; the results so far come from Chrome on Windows.

| Browser / device | Tested | Notes |
| --- | --- | --- |
| Safari (Mac) | [ ] | |
| Safari (iPhone, iOS 17+) | [ ] | |
| Safari (iPad) | [ ] | |
| Chrome (Android phone) | [ ] | |
| Samsung Internet (Android) | [ ] | |
| Firefox (desktop) | [ ] | |
| Edge (desktop) | [ ] | |

On each one, check:

- [ ] **Homepage carousel**
  - Loads, and the lens blur and colour edges show.
  - Arrow keys, scroll wheel or trackpad, and swipe all work.
  - Clicking or tapping the centre card opens the project.
  - Rotating a phone or tablet keeps the current card.
- [ ] **Fallback:** if WebGL is unavailable, the plain fallback shows instead of a blank screen.
- [ ] **Sound**
  - Clicks play after the first tap or key press: homepage, Work (keys and taps) and menu open.
  - iPhone with the silent switch on: no errors.
  - Safari takes a different startup path for sound.
- [ ] **Menu**
  - Opens and closes, the frosted glass panel looks right, and every link goes to the right page.
  - On phones, links are comfortably tappable.
- [ ] **Work page:** filters work, hover previews work (mouse only), and project pages open.
- [ ] **Short phones and landscape**
  - Content pages scroll when the screen is short.
  - This uses the CSS `:has()` feature: Safari 15.4+ and Firefox 121+.
- [ ] **Contact page**
  - The grain effect shows.
  - Form validation messages appear.
  - The email link opens a mail app.
- [ ] **Keyboard:** the "Skip to content" link appears on the first Tab, and focus outlines show on dark backgrounds and on the white menu.
- [ ] **Reduced motion:** with the device's "reduce motion" setting on, animations are calm and nothing breaks.
- [ ] **404 page:** a made-up address shows the site's 404 page with a working "Back to home".
- [ ] **No errors** in the browser console (Safari: Develop menu → Show JavaScript Console).

## Media performance (after the real media is added)

The scores so far used placeholders. Real photos and video are heavier, so repeat these tests.

- [ ] **Media prepared per MEDIA.md:** sizes, formats, posters for every video, and the atlas rebuilt.
- [ ] **Lighthouse, phone and desktop, every page.** Results so far to compare against:
  - Home: phone 90–96, desktop 99.
  - Other pages: phone 94–97, desktop 100.
  - Layout shift: 0. Accessibility: 100.
  - Best practices: 100 (since the favicon was added).
  - Search-engine score: 100 once indexing is on (it shows 69 before launch because indexing
    is deliberately blocked).
- [ ] **Largest image or poster:** appears within about 2.5s on the Lighthouse phone setting.
- [ ] **Homepage carousel**
  - Stays smooth on a mid-range phone.
  - Video cards play.
  - It stops redrawing when idle.
  - Resolution only drops on genuinely slow devices.
- [ ] **Video:** loads only when needed, one at a time, muted, pauses off-screen, and shows a poster first.
- [ ] **File sizes:** largest image under about 300 KB; reels compressed (check total page weight in Lighthouse).
- [ ] **Missing media:** a file that fails to load still falls back to its placeholder.
- [ ] **Repeat on a real iPhone and Android phone**, not just desktop emulation.
