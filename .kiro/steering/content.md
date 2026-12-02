---
inclusion: fileMatch
fileMatchPattern: ["content/**", "app/src/data/**", "admin/**"]
---

# Content rules (questions, lessons, stories, fun quiz)

## Pipeline
`content/source/*.mjs` → `node content/build.mjs` → `content/dist/seed.json` and `app/src/data/free.json`
→ Admin → **Import** `seed.json` → edit in Admin if needed → **Publish content** → S3 `free.json` (public) and
`full.json` (Premium, signed URL). Apps cache the bundle and work offline.

## Accuracy
- Every question, answer, explanation and lesson must be supported by *Discover Canada*. French comes from
  *Découvrir le Canada* (its official French edition), using its own wording — not machine translation.
- Office-holders ("Who's who") change: keep `content/source/officials.mjs` / Admin → Who's who current and dated.
- Fun-quiz entries (`content/source/fun.mjs`) are `[promptEN, promptFR, [[answerEN, answerFR] ×4 — first is correct],
  [factEN, factFR]]`. Each fact must be checked; wrong options must be clearly wrong.
- The build prints the correct-answer distribution; keep it roughly balanced across A–D. True/false answers stay close to
  50/50 (`content/test/seed.test.mjs` fails outside 45–55%): when adding statements, add true and false ones.

## Checking against the official guide
- `sh content/fetch-guide.sh` downloads the 2021 guide (EN and FR) into `content/reference/` (git-ignored, Crown
  copyright: never commit it) and extracts one text file per page.
- `node content/verify-against-guide.mjs [--chapter x] [--list]` finds questions whose answer terms aren't on one guide
  page. Today: about 3% of questions, all supported by the guide once read by a person. Run it after adding questions.
- Lessons must teach every fact their chapter's questions test, in EN and FR (answer coverage is 99%). Write them in
  our own words from the guide's facts; quote only names, titles, mottos and the anthem and oath.

## Free tier selection (in the build and in Publish)
- 3 free tests of 20 questions: 16 four-option and 4 true/false (2 true, 2 false), mixed in order like the real test, each
  format chosen round-robin across chapters so every test covers every topic. Each free question needs a story card.
- Lessons: only lessons marked `free` in Admin (by default only Chapter 1, Rights and Responsibilities). Every locked lesson ships a ~300-character preview.
- Glossary: first 5 entries.

## Style
Short sentences. One idea per explanation. Use the guide's terms. No trick questions.
