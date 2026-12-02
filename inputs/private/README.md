# Private sources
Files here are **not committed**: `.gitignore` in this folder ignores everything except this file. Use it for contracts, pricing, customer personal data and anything that must not be in the repository.

For each private source, add a row to `../INDEX.md` (sensitivity `confidential` or `private`) and write `../summaries/S-00n.md` with what the project needs to know, without the confidential figures or names. Agents that run on your machine can read these files; agents in other environments cannot, so they work from the summary.
