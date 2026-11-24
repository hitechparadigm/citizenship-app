# Design: public website

## Generator
`landing/build.mjs` (with `quiz.mjs`, `passed.mjs`, `legal.mjs`) renders static pages into `app/public/landing/**`,
plus `robots.txt` and `sitemap.xml`. Invoked by `scripts/deploy-frontends.mjs` with the real app and API URLs.
Every page gets the `CAPTURE` script (channel/code). Runtime data: `GET /pricing` (price, sale, launch offer, free-tier limits).

## Visual system: "Northern night → daylight"
| Token | Night (default) | Day (`.day`) |
|---|---|---|
| Background | `--night #08111F`, body glow: maple at top right, aurora at left | white → `#F2F6FA` with faint aurora/maple corner tints |
| Cards | `--paper #0F1B2E` | `#FFFFFF` |
| Text / muted | `#EEF2F8` / `#A3AFC2` | `#14213A` / `#4E5A6D` |
| Accent | maple-hi `#E8506A`, gold `#E6C470` | maple-hi `#B81B3B`, gold `#8C6210` |
| Lines | `rgba(255,255,255,.12)` | `rgba(20,33,58,.13)` |
Buttons use the pomegranate gradient from `app/src/brand.json`. Ice sections (`.day.band`) add a 24 px dot grid.
Night bands (`.nightband`, `.final`) have a 1 px maple→gold line at their edges. Fonts: Archivo Black (headlines,
weight 400) and DM Sans (text), self-hosted WOFF with OFL licences.

## Home page sections (order)
1. Launch/sale strip · 2. Header · 3. Hero (night): eyebrow, H1, lede, CTA, trust line, live question card, Canada outline
4. Test rules (ice) · 5. How to prepare (day) · 6. Made in Canada (night band): claims + Montréal map (`PROJECT(-73.57, 45.50)`)
7. Pricing table (day) · 8. Chapters (ice, faint navy outline) · 9. FAQ (day, two columns on wide screens) · 10. Final CTA (night) · 11. Footer.

## Responsive rules
- ≤ 900 px: single column. ≤ 640 px: stacked pricing table. ≤ 520 px: hide "Open the app", show FR/EN short labels.
  ≤ 400 px: tighter header spacing.
- Decorative maps are anchored to the content column (`calc(50% - 560px - …)`) so they never drift off-screen.

## Verification
Serve `app/public` over a local HTTP server (fonts need real URLs), stub `fetch` for `/pricing`, screenshot with
headless Chrome at 360/390/1280/1920 px, and check `performance.getEntriesByType("resource")` has no third-party hosts.
