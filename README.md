# Kash Gonzalez — portfolio

Next.js site, ready for Vercel (see "Deploying to Vercel" below; not deployed yet).

```
npm install
npm run dev      # http://localhost:3000
npm run build
```

## Where things live

| What | File |
| --- | --- |
| Name, role, location, email, Instagram, nav links | `content/site.ts` |
| All work: projects, categories, reels, photos (homepage carousel + Work + project pages) | `content/portfolio.ts` |
| Work list layout, filter labels, when filters appear | `components/work/config.ts` |
| Services page: heading, intro, services, backdrops, "Get in touch" link | `content/services.ts` |
| About page: words, lists, portrait and optional candid / behind-the-scenes photos | `content/about.ts` |
| Original photos and videos (not in git) → `npm run media` | `media-source/`, `scripts/media.mjs` |
| Contact page: heading, details, form labels and messages, project types | `content/contact.ts` |
| Contact form email sending (server only) | `app/api/contact/route.ts` |
| Page titles, descriptions, sharing image | `content/seo.ts` |
| Site address, search engine switch | `lib/seo.ts` (set via environment variables) |
| Carousel sizes, lens strength, loader timing, sound | `components/ProjectStack/config.ts` |
| Colours, fonts, spacing | `app/globals.css` |

## Adding real work

Full checklist and export settings: **[MEDIA.md](MEDIA.md)**.

1. Put originals in `media-source/projects/<project-id>/` (`cover.jpg`, `reel-01.mp4`,
   `reel-01-poster.jpg`, optional `reel-01-preview.mp4`, `photo-01.jpg` …).
2. Run `npm run media`. It makes responsive WebP photos and fingerprinted copies in
   `public/media/`, records sizes in `content/media-manifest.json`, and lists anything to check.
3. In `content/portfolio.ts`, point the project at them by name:
   `featuredVideo: media("projects/lisbon/reel-01", "What is in the shot")`.
4. Remove `placeholder: true`. Use `order` to reorder and `onHome: false` to keep a
   project off the homepage.

Notes
- Categories with no projects are hidden. Filter buttons only show once there are 6+ projects.
- Muted previews play only for the item in focus (homepage centre card, Work list, gallery);
  sound, full screen and seeking are in the viewer. Keys: Space/K play, M sound, F full screen.
- Don't add files to `public/media` by hand: everything there is cached for a year.

## Contact form

The form on `/contact` posts to `/api/contact`, which checks the enquiry again on the server
and emails it with [Resend](https://resend.com) (free plan: check resend.com/pricing for the
current monthly and daily limits). Nothing is faked: until email is set up, the form says it
isn't connected yet and points people to the email address instead. **Don't treat email as
working until a real test enquiry has arrived in the inbox.**

### Switching it on

1. **Create the Resend account** at resend.com with **kashifgonzalez@gmail.com**. This matters:
   until a domain is verified, Resend's test sender (`onboarding@resend.dev`) only delivers to
   the account owner's own address. With the account on that Gmail address, enquiries can
   arrive there before the domain is chosen.
2. **Create an API key**: Resend → API Keys → Create, permission *Sending access*. Copy it once
   and keep it only in Vercel (step 4) and, for local testing, `.env.local`. Never put it in the
   code, a commit, a chat message or an email.
3. **Verify a sending domain** (once the final domain exists): Resend → Domains → Add domain,
   then add the DNS records it shows (SPF/DKIM) at the domain registrar and wait for *Verified*.
   A Gmail address can't be verified as a sender, so this needs the site's own domain. Use a
   subdomain such as `mail.yourdomain.com` if you like.
4. **Add environment variables** in Vercel → Project → Settings → Environment Variables
   (environment *Production*; add *Preview* too only if you want previews to send):

   | Name | Value | Needed |
   | --- | --- | --- |
   | `RESEND_API_KEY` | the key from step 2 | Yes |
   | `CONTACT_TO_EMAIL` | where enquiries arrive. Defaults to kashifgonzalez@gmail.com | No |
   | `CONTACT_FROM_EMAIL` | sender, e.g. `Kashif Gonzalez <enquiries@yourdomain.com>`. Must use the verified domain. Defaults to Resend's test sender | After step 3 |

   Never prefix them with `NEXT_PUBLIC_`, which would publish them in the browser code.
5. **Redeploy** (Deployments → ⋯ → Redeploy). Environment changes only apply to new deployments.
6. **Test real delivery.** Send an enquiry from the live site using a different email address.
   Check it arrives (and isn't in spam), and that pressing Reply addresses the sender: the
   sender's address is set as *reply-to*, so replies never go to Resend. Then check Resend →
   Emails shows it as *Delivered*. Only then tick "email delivery" in PRELAUNCH.md.

Local testing: put the same variables in `.env.local` (git-ignored; see `.env.example`) and
restart `npm run dev`.

### Spam and abuse protection (server side)

- Every field is checked again on the server (required fields, lengths, email format,
  project type from the list, no line breaks in one-line fields).
- A hidden "website" field catches simple bots; they get a quiet "ok" and nothing is sent.
- Posts from other websites are refused, as are oversized requests (over 32 KB).
- At most 5 enquiries per visitor per 10 minutes. **Limit:** this counter lives in server memory,
  so it resets whenever Vercel starts a fresh server, and each server counts separately. It
  slows casual abuse but isn't a hard limit. Options, if spam ever becomes a problem:
  - a Vercel Firewall rate-limit rule on `/api/contact` (no code; check what the plan includes)
  - a shared counter in Upstash Redis via the Vercel Marketplace (free tier; a new account,
    so only with your approval)
  - a CAPTCHA-style check (e.g. Cloudflare Turnstile): most effective, but adds a visible
    widget and a third-party service

  Recommendation: launch with the current protections, keep an eye on what arrives, and add
  the Firewall rule first if needed.

### Privacy notice (recommended)

The form collects personal data (name, email, optional company, message), so UK GDPR expects
people to be told how it's used. A single line under the form linking to a short privacy note is
enough for a portfolio. The note should cover:

- **Who** is responsible: Kashif Gonzalez, with a contact email.
- **What** is collected: name, email, company (optional), project type, message.
- **Why**: only to reply to the enquiry and discuss the project. No mailing lists, no selling.
- **Lawful basis**: legitimate interests / steps before a possible contract.
- **Who else handles it**: Resend (email delivery) and Vercel (hosting). Both may process data
  outside the UK under their standard data-protection terms.
- **How long** it's kept, e.g. deleted within 12 months if no work follows.
- **Rights**: access, correction, deletion, and complaining to the ICO (ico.org.uk).
- **Cookies**: the site sets none and has no analytics, so no cookie banner is needed. Keep this
  true if analytics are ever added.

Also check whether the ICO data protection fee applies (ico.org.uk has a short self-assessment).
This is general guidance, not legal advice. The wording needs your approval before it goes on
the site.

## Domain & search engines

All addresses come from one setting, so nothing needs editing in code when the domain is
chosen. Set these in Vercel → Environment Variables (Production) and redeploy:

| Name | Value |
| --- | --- |
| `SITE_URL` | the final address, e.g. `https://www.yourdomain.com` (no trailing slash). Used for canonical links, social previews, the sitemap and robots.txt. Until set, Vercel's production `*.vercel.app` address is used |
| `SITE_INDEXING` | `on` to allow search engines. **Leave unset until launch**: until then every page says "noindex", robots.txt blocks all crawlers, and responses carry an `X-Robots-Tag: noindex` header. Preview deployments are never indexed |

- Page titles, descriptions and the sharing image: `content/seo.ts`.
- Sitemap: `/sitemap.xml`. It lists the main pages plus only finished projects: anything with
  `placeholder: true` is left out and marked noindex, even after launch.
- Structured data (schema.org Person + WebSite) is in every page: name, role, UK, email and
  Instagram only.
- Social sharing image: `public/social/share-1200x630.jpg` (1200 × 630). The current one is an
  interim typographic card; replace the file with the approved image (same name), then check
  previews with the LinkedIn Post Inspector and the Facebook Sharing Debugger.
- Favicon: concept C (approved). Source `design/favicon/final-512.png`; regenerate with `npm run icons`.

After launch: add the site to Google Search Console and submit `/sitemap.xml`.

## Deploying to Vercel (when approved)

1. Push the project to a GitHub repository (`.env.local`, `node_modules`, `.next` and the
   original media are git-ignored).
2. Vercel → Add New → Project → import the repository. Framework: Next.js (detected), no
   build settings to change. Node.js 20 or newer.
3. Add the environment variables above (`RESEND_API_KEY`, `SITE_URL`; `SITE_INDEXING` only
   at launch).
4. Deploy, then add the domain under Project → Settings → Domains and follow the DNS steps.
5. Run the checks in PRELAUNCH.md against the live address.

Phase 6 = media infrastructure ready; all media still placeholders until the real files arrive.

Phase 7A = visual polish (approved). Phase 7B = performance, mobile and accessibility refinements
(approved 2026-12-12). Phase 7C = SEO, metadata and launch preparation (in review). Everything
still to do before launch is tracked in PRELAUNCH.md.
