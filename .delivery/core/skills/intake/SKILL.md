---
name: intake
description: Read new source documents (SOW, sales notes, meeting transcripts, research) and turn them into a cited project brief with open questions. Use when documents are added to inputs/sources/, before writing epics, and when sources change.
---

# Intake

Read `inputs/README.md` first. It defines where sources live and what the register means.

## Steps
1. **Check the register.** Run `node scripts/inputs-check.mjs`. Every file in `inputs/sources/` must have a row in `inputs/INDEX.md` (id, path, type, date, supplier, sensitivity). Add rows for new files with the next free id; never reuse or renumber an id. If a file's date, supplier or type is unknown, write `unknown` and list it as an open question.
2. **Read each new source completely.** For transcripts, use `inputs/_templates/transcript-summary.md` to write `inputs/summaries/S-00n.md`: who was there, decisions, requirements stated, commitments made, questions raised, and actions with owners. Keep quotes short and mark where they are in the source (timestamp, page or section).
3. **Update `inputs/brief.md`** (copy `inputs/_templates/brief.md` if it does not exist). Every statement ends with its source ids, such as `[S-002, S-005]`. Sections: goals and success, users and personas, scope (in/out), constraints (budget, dates, regulations, platforms), integrations, risks, and **open questions**.
4. **Reconcile.** Where sources disagree (an SOW says one thing, a call says another), write both with ids under "Conflicts" and let the owner resolve them. Later sources do not silently override earlier ones, and a sales note does not override a signed SOW.
5. **Label.** Mark each brief line as `stated` (a source says it), `inferred` (you concluded it, say from what) or `assumption` (nobody said it; who must confirm).
6. **Report.** Give the owner a short list: what is new, what changed, what conflicts, and the questions that block the next step. Do not proceed to epics while a blocking question is open, unless the owner says to.

## Quality checks
- Could someone find the sentence in the source behind each brief line in under a minute?
- Are all numbers, dates, names and commitments in the brief actually in a source?
- Is anything in the brief that only appears in your own reasoning? Move it to `inferred` or `assumption`.
- Is anything sensitive (personal data, prices, contract terms) written where the repository's audience should not see it? Use the id and a summary instead.
