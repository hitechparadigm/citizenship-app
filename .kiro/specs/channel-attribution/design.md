# Design: channel attribution

## Data flow
1. **Website:** an inline script in every generated page (`CAPTURE` in `landing/build.mjs`) writes `localStorage.tnp_src`
   (first visit wins) and `tnp_code`.
2. **App (web):** `app/src/lib/attribution.ts` → `captureFromUrl()` at boot (same keys, same rules); `getSrc()`, `getCode()`, `clearCode()`.
3. **First `/me` call:** `store.tsx` calls `GET /me?src=<name>`; `routes/me.ts` creates `PROFILE`/`USERS` with `src` and
   calls `bump(src, {signups: 1})`.
4. **Later events:** `startTrial` → `bump(src, {trials: 1})`; `grantPremium` → `{purchases: 1, revenueCents}` or `{codes: 1}`.
5. **Report:** `GET /admin/channels` reads `STATS` items with `sk` starting `src#` (`routes/admin.ts → channels`).

## Storage
`pk = STATS, sk = src#<name>`, attributes `signups, trials, purchases, revenueCents, codes, updatedAt`, updated with
`UpdateCommand ADD` (`backend/src/lib/attribution.ts → bump`). Errors are logged and swallowed.

## Built-in channel names
`quiz` (quiz CTAs), `home-banner` (home-page launch strip), `fb-share`, `wa-share`, `tg-share`, `x-share`,
`link-share`, `app-share` (shared quiz results), `direct` (none).

## Limits
Attribution is per browser and first-touch: a visitor who switches devices before signing up counts as `direct`.
Visits and quiz completions are not counted (no analytics by design).
