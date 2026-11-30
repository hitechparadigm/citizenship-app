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
- The build prints the correct-answer distribution; keep it roughly balanced across A–D.

## Free tier selection (in the build and in Publish)
- 3 free tests of 20 questions, chosen round-robin across chapters so each covers every topic.
- Lessons: only lessons marked `free` in Admin (by default the whole Rights and Responsibilities chapter and the first lesson of every chapter). Every locked lesson ships a ~300-character preview.
- Glossary: first 5 entries.

## Style
Short sentences. One idea per explanation. Use the guide's terms. No trick questions.
