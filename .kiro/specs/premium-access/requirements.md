# Requirements: Premium access, pricing and payments

## Introduction
Premium is a one-time purchase giving 12 months of full access on up to 3 devices. Prices, sales, discount codes and a
free trial are controlled by admins; the server is the only authority on price and Premium status.

## Glossary
- **Entitlement** — the `USER#<sub> / ENT#premium` record.
- **Offer** — the price shown and charged, from `computeOffer` (base price, live sale, discount code).
- **Device** — one app install or browser, identified by a random `x-device-id`.

## Requirement 1: Server-computed price
**User story:** As a buyer, I want the price I see to be the price I pay, so that I can trust the checkout.

#### Acceptance criteria
1. WHEN the app requests `GET /pricing` THE SYSTEM SHALL return the base price, currency, live sale (if any) and the resulting price.
2. WHEN a discount code is supplied THE SYSTEM SHALL apply it only if it is active, not expired and has uses left, and SHALL report `codeStatus` valid or invalid.
3. WHEN both a sale and a code apply THE SYSTEM SHALL charge the larger discount, not both.
4. THE SYSTEM SHALL compute the checkout amount on the server and SHALL ignore any amount sent by the client.
5. WHEN the computed price is 0 THE SYSTEM SHALL grant Premium without a payment page and SHALL count one use of the code.

## Requirement 2: 12-month Premium
**User story:** As a learner, I want one payment to cover my whole preparation, without a subscription.

#### Acceptance criteria
1. WHEN a payment is confirmed THE SYSTEM SHALL set Premium active until 365 days after the later of now and the current paid end date.
2. WHEN Premium has more than 30 days left THE SYSTEM SHALL refuse a new checkout with 409.
3. WHEN the same payment is reported more than once THE SYSTEM SHALL grant it only once (idempotency by payment reference).
4. WHEN Premium has ended THE SYSTEM SHALL treat the user as free and SHALL show the end date and a renew option.

## Requirement 3: Payment providers
#### Acceptance criteria
1. WHEN Stripe sends `checkout.session.completed` with `payment_status = paid` and a valid signature (≤ 5 minutes old) THE SYSTEM SHALL grant Premium.
2. IF a webhook signature or shared secret is invalid THEN THE SYSTEM SHALL respond 400/401 and grant nothing.
3. WHEN a PayPal order is captured THE SYSTEM SHALL grant Premium only if the captured amount and currency match the stored order.
4. WHEN RevenueCat reports an Apple or Google purchase THE SYSTEM SHALL grant the same entitlement, so one purchase works on every platform.
5. WHERE a provider's keys are placeholders THE SYSTEM SHALL hide that payment button.

## Requirement 4: Device limit
#### Acceptance criteria
1. WHILE Premium is active THE SYSTEM SHALL allow Premium on at most 3 devices at once.
2. WHEN a fourth device requests Premium content THE SYSTEM SHALL report `deviceLimit` and SHALL let the user remove a device.
3. WHEN a device has not been used for 30 days THE SYSTEM SHALL drop it from the list.
4. WHEN an account registers 8 new devices or removes 6 devices within 30 days THE SYSTEM SHALL flag it for admin review.

## Requirement 5: Free trial
#### Acceptance criteria
1. WHERE `trialDays` > 0 THE SYSTEM SHALL offer a free trial of that length to signed-in accounts that have never had Premium or a trial.
2. WHEN a user starts the trial THE SYSTEM SHALL grant Premium (source `trial`) for `trialDays` without payment details.
3. IF the account, or another account with the same email, has used a trial THEN THE SYSTEM SHALL refuse with 409.
4. WHILE a trial is active THE SYSTEM SHALL allow a purchase, and the purchased 12 months SHALL start on the purchase date.
5. THE SYSTEM SHALL keep only a SHA-256 hash of the email to enforce one trial per email after account deletion.

## Requirement 6: Admin control
#### Acceptance criteria
1. WHEN an admin saves pricing THE SYSTEM SHALL validate base price (0–1000), sale % (0–99), code format and % (1–100), trialDays (0–30) and that the quiz code exists.
2. THE SYSTEM SHALL let admins grant or revoke Premium and reset a user's devices.
