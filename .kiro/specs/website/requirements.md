# Requirements: public website (truenorthpass.ca)

## Introduction
The website explains what True North Pass is, lets visitors try a real question and start a free test, shows the price
and offers, and builds trust (made in Canada, data in Canada, no trackers). It must be fast, bilingual and indexable.

## Requirement 1: Clarity
1. THE SYSTEM SHALL state in the first screen, in both languages, that this is Canadian citizenship test preparation.
2. THE SYSTEM SHALL let visitors answer a sample question from the free bank on the home page, with explanation and story.
3. THE SYSTEM SHALL show the real test rules (20 questions, 45 minutes, 15 to pass) with a link to IRCC.
4. THE SYSTEM SHALL say it is independent and not affiliated with the Government of Canada (footer and FAQ).

## Requirement 2: Offers
1. WHERE a sale is live THE SYSTEM SHALL show it in the top strip with the sale price and end date.
2. WHERE no sale is live and a launch code is set THE SYSTEM SHALL show "Launch offer: N% off Premium — {price} instead of {base} with code X. Ends {date}." with a button to `/premium?code=X&src=home-banner`.
3. THE SYSTEM SHALL compare Free and Premium in a table that matches the current free tier.

## Requirement 3: Trust claims
1. THE SYSTEM SHALL show "Made in Canada", "Your data stays in Canada" and "No ads, no trackers" in the hero, and a section explaining each claim, with a map marking Montréal.
2. THE SYSTEM SHALL make no request to any third-party host when loading the website (fonts and assets self-hosted).
3. THE SYSTEM SHALL answer "Where is my data stored?" in the FAQ.
4. IF a claim stops being true THEN the copy and privacy policy SHALL change in the same release.

## Requirement 4: Navigation and sign-in
1. THE SYSTEM SHALL offer Practice questions, Fun quiz, language switch, Sign in and Open the app in the header (shortened on phones without wrapping or clipping at 360 px).
2. WHEN a returning user chooses Sign in THE SYSTEM SHALL open `/signin`, a single-button sign-in page, then Home.
3. WHEN a visitor opens `/` THE SYSTEM SHALL show the website unless the browser has finished app setup (`app=1` cookie) or the URL has `?app=1`.

## Requirement 5: Quality
1. THE SYSTEM SHALL render correctly at 360, 390, 1280 and 1920 px in English and French.
2. THE SYSTEM SHALL meet WCAG 2.1 AA contrast in both night and day sections, show visible focus, and respect reduced motion.
3. THE SYSTEM SHALL provide canonical, hreflang, Open Graph tags, FAQ structured data, a sitemap and robots.txt.
