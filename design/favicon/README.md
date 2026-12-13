# Favicon

**Approved: concept C (two-tone)**, copied to `final-512.png`; icons generated with
`npm run icons`. To change it later, replace `final-512.png` and run the command again.

## Concepts considered

Three minimal KG monograms in the site's own typeface (DM Mono 500) and monochrome palette.
`concepts.png` shows each one large, at 64/32/16 px, and in light and dark browser tabs.

| File | Concept |
| --- | --- |
| `concept-a-512.png` | **A · Card**: light grey tile (#efefef, the menu card), black KG |
| `concept-b-512.png` | **B · Outline**: black tile, white KG, soft grey frame (the glass card outline) |
| `concept-c-512.png` | **C · Two-tone**: black tile, white K and 50% grey G (the name / role colours) |

Once one is approved:

1. Copy it to `design/favicon/final-512.png`.
2. Run `npm run icons`. That makes `app/favicon.ico`, `app/icon.png`, `app/apple-icon.png` and
   `public/icons/icon-192.png` / `icon-512.png`.
3. Rebuild. Next.js links the icons in every page, and the home-screen manifest picks them up.
