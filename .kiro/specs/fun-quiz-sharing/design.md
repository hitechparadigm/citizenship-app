# Design: quiz and sharing

## Components
| Piece | File |
|---|---|
| Quiz pages (intro, play, result), texts EN/FR, ranks, client script | `landing/quiz.mjs` (`QUIZ`, `tierFor`, `quizPages`, `MAP`, `PROJECT`) |
| Fun-question bank | `content/source/fun.mjs` — `[promptEN, promptFR, [[answerEN, answerFR] ×4, first correct], [factEN, factFR]]` |
| Guide questions | free bundle questions with 4 options (from `content/build.mjs` output) |
| Share images | `landing/og-quiz.py` → `og-quiz-<lang>-<0..10|x>.png` + `.jpg`, `og-pass-<lang>-<15..20>.png` + `.jpg` |
| Passed pages | `landing/passed.mjs` |
| App share helpers | `app/src/lib/share.ts` (passed exam), `app/app/quiz.tsx` results |
| Routing | CloudFront Function: `/(how-canadian|fr/quiz-canadien|passed|fr/reussi)(/N)?` → `/landing/…/index.html` |

## Page generation
`quizPages()` returns one intro page and eleven score pages per language. Each score page has `og:title` (the share
text), `og:image` (JPEG), `og:image:alt`, and a `friend` banner. Data (both question pools) is embedded as JSON; the
client script shuffles, runs the 10 questions, renders the result card and wires share links.

## Offer bar
After `finish()`, `showOffer()` calls `GET /pricing`. If `quizOffer` exists: headline "Prepare for the Canadian
citizenship test: Premium for {price} (regular {base})", detail line with question count, code and end date, button
"Get {p}% off" → `/premium?code=…&src=quiz&lang=…`. Else if `trialDays > 0`: trial variant. Money is formatted with
`Intl.NumberFormat` (`en-CA` / `fr-CA`).

## Share images
Rendered by headless Chrome from HTML using Archivo Black, Inter/DM Sans, Noto Color Emoji and the Natural Earth
Canada outline (`landing/canada.geo.json`, Lambert conformal conic). PNG kept for "Save image"; JPEG (quality 85,
~80–95 KB) used for `og:image`.

## Testing
Render the quiz page in headless Chrome with `fetch` stubbed to a fake `/pricing`, auto-answer 10 questions, then read
`#ostrip`, `#waShare` and the result DOM (see commit history for the harness). Validate the fun bank: 4 options each,
no duplicate prompts or options, EN and FR present.
