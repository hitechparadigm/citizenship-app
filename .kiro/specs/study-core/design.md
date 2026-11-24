# Design: study app core

## State
`app/src/store.tsx` holds `settings` (lang, theme, textSize, testDate, province, onboarded, daily, streak, freeBest),
`content` (bundled `free.json` → CDN `free.json` → Premium `full.json`), `progress` (Premium only; synced with
`PUT /me/progress` after 1.5 s), `me` (from `/me`) and `offer` (from `/pricing`).

## Screens
| Screen | File | Notes |
|---|---|---|
| Home | `app/app/(tabs)/index.tsx` | Free: `FreeHero`, `TestDateCard`, `DailyCard`, free tests, quiz card, Who's who, Premium card. Premium: dashboard cards from `src/components/dashboard.tsx` |
| Learn | `app/app/(tabs)/learn.tsx` | Chapters → lessons; lock icon for locked lessons |
| Lesson | `app/app/lesson/[id].tsx` | Full lesson, or preview + offer when locked; Listen (expo-speech) |
| Quiz | `app/app/quiz.tsx` | Modes: free, mock, chapter, mistakes, marathon, smart, retry. Free modes: free, chapter, retry. Results: retry → offer → review |
| Premium | `app/app/premium.tsx` | See the premium-access spec |
| Settings | `app/app/(tabs)/settings.tsx` | Account card (signed in) / preferences first (signed out) |
| Sign in | `app/app/signin.tsx` | One button → Cognito hosted UI → Home |
| Layout | `app/app/(tabs)/_layout.tsx` | Bottom tabs on phones; left sidebar ≥ 900 px with account and Premium card |

## Rules in code
- `TEST = { questions: 20, passMark: 15, minutes: 45 }` (`app/src/config.ts`).
- Quiz builders and scoring in `app/src/lib/quiz.ts`.
- Back buttons use `goBack(fallback)` from `app/src/lib/nav.ts`.
- `app=1` cookie set only when `settings.onboarded` is true (so `/` shows the website until setup is done).
- All strings in `app/src/i18n.ts` (EN/FR).

## Testing
`npx tsc --noEmit` in `app/`. Manual: free test from the website link → ✕ returns Home; free test results show retry
before the offer; locked lesson shows preview; Home order for a new visitor.
