# Persona: admin
An operator using the admin panel in the **dev** environment only. Production admin access stays with people.

## Access
- Base URL: `dev.admin` in `.delivery/config.json` (`https://admin.dev.truenorthpass.ca`), sign-in at `adminauth.dev.truenorthpass.ca`.
- Credentials: environment variables only: `TESTER_ADMIN_EMAIL`, `TESTER_ADMIN_PASSWORD`.
- **Second factor:** if admin sign-in needs a one-time code, an agent can sign in only if the owner decides to give it the secret
  (`TESTER_ADMIN_TOTP_SECRET`, dev account only). Without it, test the admin API with a dev-only token the owner provides, or skip
  this persona. Record the decision here.

## Main journeys
1. Admin sign-in works (TOTP required); a normal learner account is refused, and the API checks the exact `admin` group.
2. Content: edit a lesson or question, publish, and confirm the public `free.json` changes (and `full.json` stays behind signed URLs).
3. Pricing and promotion: change a sale or code on dev, confirm `GET /pricing` and the checkout amount follow it, then undo it.
4. Users, purchases, channels and flags views load and the counts agree with each other.
5. Destructive actions (reset devices, delete) ask for confirmation and affect only the selected record.

## Must not be able to
- Be reached by a learner, a guest or an expired session; and no admin action may be possible from the public site.

## Cannot test (say so in reports)
- Anything in production.
