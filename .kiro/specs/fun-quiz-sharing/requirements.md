# Requirements: "How Canadian are you?" quiz and result sharing

## Introduction
A free 10-question quiz (5 questions from the study guide, 5 fun ones) gives a rank people want to share. Shared links
show a rich preview, bring friends back to the quiz, and lead serious learners to practice tests and Premium.
Passed practice exams (15–20/20) can be shared the same way.

## Requirement 1: The quiz
**User story:** As a visitor, I want a quick, fun quiz with no sign-up, so I can test myself in two minutes.

#### Acceptance criteria
1. WHEN a visitor starts the quiz THE SYSTEM SHALL pick 5 random guide questions and 5 random fun questions and alternate them.
2. WHEN the visitor answers THE SYSTEM SHALL show right/wrong, the correct answer and a short explanation or fact, and tag the question "From the study guide" or "Just for fun".
3. THE SYSTEM SHALL keep the fun-question bank at 100+ checked questions, each with an English and French version.
4. THE SYSTEM SHALL state that the "just for fun" questions are not on the citizenship test.
5. THE SYSTEM SHALL say on the first screen that the site is Canadian citizenship test prep.

## Requirement 2: Ranks and result card
#### Acceptance criteria
1. WHEN the quiz ends THE SYSTEM SHALL show the score out of 10, a rank (True North Legend 10, Maple Leaf All-Star 8–9, Honorary Canuck 6–7, Double-Double in Training 4–5, Rookie Season 0–3), a mascot and a one-line blurb.
2. WHERE the visitor prefers reduced motion THE SYSTEM SHALL not animate confetti or leaves.

## Requirement 3: Sharing
#### Acceptance criteria
1. THE SYSTEM SHALL offer Facebook, WhatsApp, Telegram, X, copy link, save image, and the phone's share sheet where available.
2. WHEN a result is shared THE SYSTEM SHALL link to a per-score page (`/how-canadian/<n>/`, `/fr/quiz-canadien/<n>/`) whose Open Graph image and title show that score.
3. THE SYSTEM SHALL serve link-preview images as JPEG under 300 KB (WhatsApp drops larger images); the downloadable image may be PNG.
4. THE SYSTEM SHALL tag each shared link with its network (`?src=fb-share`, `wa-share`, `tg-share`, `x-share`, `link-share`, `app-share`).
5. WHEN a friend opens a shared score page THE SYSTEM SHALL show "A friend scored N/10 and earned <rank>. Can you beat it?".
6. THE SYSTEM SHALL use `api.whatsapp.com/send` (not `wa.me`) so emoji survive on desktop.
7. THE SYSTEM SHALL share only the score and rank — never a name or email.

## Requirement 4: From quiz to studying
#### Acceptance criteria
1. WHEN the result shows THE SYSTEM SHALL offer a free 20-question practice test.
2. WHERE a launch offer code is set and valid THE SYSTEM SHALL show, directly under the score card, a bar naming the citizenship test, the discounted and regular price, what Premium includes, the code and its end date, with a button to `/premium?code=<code>`.
3. WHERE no code is set but a trial is available THE SYSTEM SHALL show the trial offer in the same place.

## Requirement 5: Passed-exam sharing
#### Acceptance criteria
1. WHEN a user passes a 20-question practice exam THE SYSTEM SHALL offer sharing to the same networks with a per-score page (`/passed/<15–20>/`).
