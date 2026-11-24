# Requirements: study app core (free tier, tests, lessons, progress)

## Introduction
The study app lets anyone practise right away without an account, and gives Premium users the full bank, an exam
simulator that mirrors the real test, lessons, and saved progress across devices. Value comes first; offers appear
after the user has done something useful.

## Requirement 1: Free practice without an account
1. THE SYSTEM SHALL offer 3 fixed free tests of 20 questions, each covering every chapter, without sign-in.
2. WHEN a free test ends THE SYSTEM SHALL show the score, pass/fail at 15/20, a review of every answer, and a retry of up to `freeMistakes` missed questions.
3. THE SYSTEM SHALL keep each free test's best score on the device and SHALL suggest the next free test on Home.
4. THE SYSTEM SHALL show lessons marked free in Admin (one sample by default) in full; WHEN a free user opens a locked lesson THE SYSTEM SHALL show its opening and then the Premium offer.
5. THE SYSTEM SHALL offer a question of the day with a streak, free for everyone.

## Requirement 2: Home for free users (value first)
1. THE SYSTEM SHALL show, in order: the next free practice test, question of the day, the free tests with best scores, the fun quiz, Who's who, and one Premium card at the bottom.
2. THE SYSTEM SHALL show the test date as a neutral card (countdown free; daily plan Premium).
3. WHERE the trial is available THE SYSTEM SHALL label Premium buttons "Try Premium free for N days".

## Requirement 3: Premium study
1. THE SYSTEM SHALL provide an exam simulator: 20 random questions, 45-minute timer, results at the end.
2. THE SYSTEM SHALL provide practice by chapter, review of mistakes, a smart test weighted to weak chapters, flashcards, stories and all lessons with text-to-speech.
3. THE SYSTEM SHALL save progress on the server and merge it across devices; Home SHALL show readiness, a countdown with a daily plan, the chapter to study next and milestones.

## Requirement 4: Results that lead to the next step
1. WHEN a free test ends THE SYSTEM SHALL show "Retry my mistakes" before any offer.
2. THE SYSTEM SHALL tie the offer to what was missed: "You missed questions on <chapters>. Premium has <n> questions on these chapters…".
3. WHEN a 20-question test is passed THE SYSTEM SHALL offer to share the result (score only).

## Requirement 5: Your province or territory
**User story:** As a learner, I want to practise questions about where I live, because one may come up on my test.

#### Acceptance criteria
1. WHEN a learner has chosen a province or territory THE SYSTEM SHALL offer a free "Your province" set: capital, region (one of the guide's five), who heads the government, who represents the Crown (Lieutenant Governor) or, in territories, the federal government (Commissioner), the legislature's name, and the current Premier and Lieutenant Governor/Commissioner by name.
2. THE SYSTEM SHALL generate the named questions from the published Who's who, show its "as of" date in the explanation, and omit a named question when the name isn't published.
3. WHILE Premium, THE SYSTEM SHALL include at most one question about the learner's province in each exam simulation and smart test.
4. THE SYSTEM SHALL say that a province question may come up and that the official guide covers Canada as a whole.
5. IF no province is chosen THEN THE SYSTEM SHALL invite the learner to choose one (Who's who).

## Requirement 6: Navigation and accounts
1. WHEN a screen is opened directly from a link (no history) THE SYSTEM SHALL make its back/close button go Home (Learn for lessons, glossary, flashcards).
2. WHEN a signed-out user is on Home on a phone THE SYSTEM SHALL show a Sign in button; `/signin` SHALL offer one button and return Home.
3. THE SYSTEM SHALL put language, theme and text size first in Settings for signed-out users, and the account card first for signed-in users (with Sign out).
4. THE SYSTEM SHALL work in English and French throughout, with text size options on the web (A, A+, A++).
