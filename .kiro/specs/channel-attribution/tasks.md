# Implementation plan: channel attribution

- [x] 1. Capture `?src=`/`utm_source` and `?code=` on website pages and in the app
  - _Requirements: 1.1, 1.2, 1.3_
- [x] 2. Save channel on first `/me`; count sign-ups
  - _Requirements: 2.1_
- [x] 3. Count trials, purchases + revenue, free-code grants; atomic, non-blocking
  - _Requirements: 2.2, 2.3_
- [x] 4. Admin → Channels report and link maker
  - _Requirements: 3.1, 3.2_
- [x] 5. Privacy policy disclosure
  - _Requirements: 4.1, 4.2_
- [ ] 6. Optional: count quiz completions per channel with a privacy-safe, rate-limited public counter (needs a decision record)
