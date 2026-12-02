---
name: verify-fix
description: Verify that a fix or feature works on the deployed dev build and record the result on its issue. Use when an issue is in Testing or labelled needs-verification.
---

# Verify a fix

1. **Read the issue** (`issue_read`, with comments). Find the builder's "ready to verify" comment: commit, deploy run, what to check.
   Note the acceptance criteria. If there are none, ask the builder to add them and stop.
2. **Confirm the build.** Fetch the dev version endpoint (`.delivery/config.json`). It must include the commit named in the builder's
   comment. If not, comment "not deployed yet" and stop; do not verify an older build.
3. **Run the original steps** from the bug, then each acceptance criterion, as the issue's persona. Also check one neighbouring path
   that the change could have broken, and say which.
4. **Comment the result** using this shape:
   ```
   Verification: PASS | FAIL
   Build: <commit>, checked <date>
   Persona: <persona>
   Steps and results:
   1. <step> → <result>
   Criteria: [x] <criterion> / [ ] <criterion + what happened>
   Also checked: <neighbouring path> → <result>
   ```
5. **PASS**: remove `needs-verification`, close the issue (state reason completed), set Status to Done.
   **FAIL**: keep it open, set Status to In Progress, say what differs from expected. Never close on a partial pass.
6. A second FAIL on the same issue: stop and ask the owner. Do not retry indefinitely.
7. Never verify by reading code, and never from memory of an earlier check: use the current dev build.
