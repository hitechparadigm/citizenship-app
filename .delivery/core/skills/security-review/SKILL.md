---
name: security-review
description: Review the project's security controls against known vulnerabilities with the installed scanners, the threat model and AWS guidance, and file findings as issues. Use for a full review before a release, or for an issue labelled needs-security-review.
---
# Security review
1. **Scan.** `node scripts/security-scan.mjs --json`. Note which scanners ran and which were missing; a missing scanner goes in the report as a gap.
2. **Triage each finding.** Is it real (not a test fixture, not a false positive)? Severity and priority from the triage table in your role. Group duplicates (one dependency with ten advisories is one finding).
3. **Check the threat model.** For each threat and mitigation in docs/threat-model.md (or the security doc): does the named control exist (code path, IAM policy, WAF rule, test)? A missing control is a finding. A threat with no mitigation and no owner decision is a finding.
4. **Check the agents' limits.** The roles in `.delivery/core/agents/` match `docs/agents.md`; nothing widened a role without a reason in the changelog; the never-run list still holds the production deploy commands.
5. **For a change** (`needs-security-review`): read the commits; check input validation at trust boundaries, authorization on every route, secrets handling, least privilege for new permissions, logging without personal data. Verdict per point.
6. **File findings** (search first; one issue each), titled as the problem (under 100 characters), in this shape (the linter checks it; `docs/writing-issues.md` → Security findings):
   ```
   ## Finding          what is wrong. Severity: <critical|high|medium|low>. Priority: P<0-2>. Blocks release: yes|no
   ## Evidence         scanner and rule, file:line or code path; why no recorded decision covers it
   ## Guidance broken  Security pillar area, Agentic AI Lens practice, OWASP or CIS id
   ## Suggested fix    the change, or the decision the owner could record instead
   ## Verification     Verified by: automated   How: the scanner no longer reports it, and the test that covers the fix
   ```
   Labels: `bug`, `found-by:security-agent`, `area:security`, the priority, `agent:builder`.
7. **Report** as a comment on the review issue (or the item reviewed): scanners run and missing, counts by severity, findings filed with links, what blocks release. End with a `Next:` line. For a change you approve, remove `needs-security-review`.
