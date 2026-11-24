---
inclusion: fileMatch
fileMatchPattern: ["landing/**", "app/public/**"]
---

# Website (truenorthpass.ca) rules

## How it's built
- `node landing/build.mjs <appUrl> <apiUrl>` writes static HTML to `app/public/landing/**`; `expo export` copies it
  into the web build; `scripts/deploy-frontends.mjs` uploads to S3 and invalidates CloudFront.
- The CloudFront Function in `infra/lib/stack.ts` maps clean URLs (`/`, `/fr/`, `/how-canadian/7/`, `/passed/18/`,
  `/practice-questions/`, legal pages) to these files. `/` shows the website unless the `app=1` cookie is set
  (set only after app onboarding) or `?app=1` is in the URL.
- Every page gets a tiny inline script that stores `?src=` (first visit wins) and `?code=` in localStorage.
- Live price, sale banner, launch offer and trial come from `GET /pricing` at runtime.

## Design system ("Northern night", night hero → daylight content)
- Tokens in the `CSS` constant in `landing/build.mjs`: night `#08111F`, deep `#0B1729`, paper `#0F1B2E`,
  ink `#EEF2F8`, slate `#A3AFC2`, maple gradient from `app/src/brand.json`, maple-hi `#E8506A`, gold `#E6C470`,
  aurora `#3FC1A5`. `.day` sections re-map the same variables to light values (ink `#14213A`, white/ice backgrounds).
- Fonts: Archivo Black (`--fd`, headlines; weight 400 only — never synthesize bold) and DM Sans (`--f`, text),
  self-hosted WOFF. Never link Google Fonts or any CDN.
- One bold element per view; motion only for the hero question card and the Montréal marker; respect
  `prefers-reduced-motion`.
- Check every change at 360, 390, 1280 and 1920 px; nothing may wrap awkwardly or clip in either language.

## Copy
- Every string exists in `S.en` and `S.fr` (and `QUIZ.en`/`QUIZ.fr`). Keep claims verifiable (see `docs/security.md`).
- Say what the site is in the first screen: "Canadian citizenship test prep".
