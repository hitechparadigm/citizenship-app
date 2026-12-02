# Persona: user
A signed-in learner or customer. Uses a dedicated **test account in the dev environment**.

## Access
- Base URL: from `.delivery/config.json`.
- Sign-in is through Cognito on `auth.dev.truenorthpass.ca`. Credentials come from environment variables only, never files or chat:
  - `TESTER_USER_EMAIL`, `TESTER_USER_PASSWORD` (a dev-only account created for testing; the owner creates it).
- API calls from this persona send an `x-device-id` header (any stable random value); Premium checks need it.
- Payments: Stripe **test mode** only, using Stripe's published test cards. Dev refuses live payments; no real money.
- AI coach: dev has a shared cap of 500 questions a day for everyone. A free account gets 3 questions in total, a trial 10 a day, paid Premium 50 a day. Spend them carefully.

## Main journeys
1. Sign in, reload, sign out, sign in again. Progress syncs only for Premium.
2. Free account: Chapter 1 is open, other chapters are locked with a preview; ask the coach 3 questions, then the 4th is refused with the right message (English and French).
3. Trial: needs a verified email; one per person; check what unlocks and for how long.
4. Checkout with a Stripe test card: Premium appears after the webhook; buying again within 30 days of the end is refused.
5. Premium: all lessons and questions, coach 50 a day, up to 3 devices (a 4th device is refused with a way to remove one).
6. Coach: answers in French when the question or the app language is French; refuses off-topic requests and attempts to reveal its instructions; never shows links outside canada.ca.
7. Delete the account (a throwaway account), then confirm sign-in no longer works and the data is gone.

## Must not be able to
- Read or change another user's data, use paid content without entitlement, exceed 3 devices, or ask more coach questions than the plan allows (try 10 parallel requests: no more than the allowance may be answered).

## Cannot test (say so in reports)
- Real payments, app-store purchases, push notifications, behaviour on real devices.
