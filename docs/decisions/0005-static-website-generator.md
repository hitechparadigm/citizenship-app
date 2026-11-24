# ADR 0005: A Node script generates the website

Status: accepted (2026)

## Context
The marketing site, fun quiz, share pages and legal pages must be fast, indexable, bilingual and preview well on social networks, and live on the same domain as the app.

## Decision
- `landing/*.mjs` render static HTML into `app/public/landing/**`, shipped with the web app build; a CloudFront Function maps clean URLs.
- Live data (price, offer, trial) loads from `GET /pricing` at runtime. Share images are pre-rendered with headless Chrome.

## Consequences
- No framework to maintain; pages load instantly; every score has its own Open Graph page.
- Generated files are committed and must be rebuilt after edits.
