# Persona: guest
A visitor with no account. Uses only public pages and public API routes.

## Access
- Base URL: the `dev.web` and `dev.api` values in `.delivery/config.json`.
- Credentials: none.

## Main journeys
1. Open `/` (landing page) in English, then `/fr`; check titles, links and the language switch.
2. Take a free practice test without signing in (three free tests, 20 questions each, with the mix of four-option and true/false questions); finish it and read the explanations.
3. Open Chapter 1 lessons (free) and a lesson from another chapter (locked: preview and offer, not the full text).
4. Play the fun quiz at `/how-canadian/` and open the result pages `/how-canadian/<0-10>/` and `/passed/<15-20>/`: each returns 200 with `og:title`, `og:description`, `og:image` (a JPEG under 300 KB); `?src=wa-share` must not change the page.
5. Open every public page linked from the landing page and footer (privacy, terms, data deletion when published); none may return an error.
6. Protected routes: `GET /me` returns 401, `POST /coach` needs sign-in, an unsigned `POST /pay/stripe/webhook` returns 400, `GET /pricing` returns a price with a currency.
7. The public content file `/free.json` must contain only Chapter 1 lessons in full and previews of the rest.

## Must not be able to
- Read another person's data, call an authenticated API route, read full text of a locked lesson, or reach `admin.dev.truenorthpass.ca` content without signing in.

## Cannot test (say so in reports)
- Anything that needs a real phone, a payment card, or a messaging app's own preview rendering (WhatsApp, Facebook). Check the tags and the image; the owner confirms how the app renders them.
