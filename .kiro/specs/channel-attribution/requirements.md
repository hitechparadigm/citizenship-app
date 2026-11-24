# Requirements: channel attribution

## Introduction
The owner promotes the app in many places (Facebook pages, Telegram, newcomer groups, classes). Without third-party
analytics, the system must still show which channels bring sign-ups, trials and purchases.

## Requirement 1: Capture the channel
**User story:** As the owner, I want every link I post to carry a channel name, so I can see what works.

#### Acceptance criteria
1. WHEN a visitor opens any website or app page with `?src=<name>` (or `utm_source`) THE SYSTEM SHALL store the name in the browser, unless a channel is already stored (first visit wins).
2. THE SYSTEM SHALL accept only names of 1–30 characters from `a–z`, `0–9`, `-`, `_` (lower-cased) and ignore anything else.
3. WHEN a link carries `?code=<CODE>` THE SYSTEM SHALL store the code and pre-fill it on the Premium screen; IF the code is invalid THEN THE SYSTEM SHALL drop it silently.

## Requirement 2: Record and count
#### Acceptance criteria
1. WHEN an account calls `GET /me` for the first time THE SYSTEM SHALL save the stored channel on the profile and count one sign-up for it (or for `direct`).
2. WHEN that account starts a trial, makes a paid purchase, or receives a free grant THE SYSTEM SHALL count a trial, a purchase with its revenue in cents, or a free-code grant for the account's channel.
3. THE SYSTEM SHALL update counters atomically and SHALL never fail a sign-up or purchase because counting failed.

## Requirement 3: Report
#### Acceptance criteria
1. WHEN an admin opens Channels THE SYSTEM SHALL list each channel with sign-ups, trials, purchases, buy rate, revenue and free-code grants, sorted by revenue, with totals.
2. THE SYSTEM SHALL offer a link maker that turns a page and a channel name into a `?src=` link.

## Requirement 4: Privacy
1. THE SYSTEM SHALL disclose in the privacy policy that the first channel name is saved with the account.
2. THE SYSTEM SHALL not use cookies or third-party services for attribution.
