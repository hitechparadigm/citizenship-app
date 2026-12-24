# Android release (Google Play)

Shared task list for whoever works on the Android release (Kiro IDE, kiro-cli or a person).
Run `git status` and `git log` before you start, tick items when they are committed, and add a short note.

## Done

- [x] App ID `ca.truenorthpass.app` (Android and iOS) and link scheme `truenorthpass` (`app/app.json`, `app/src/lib/auth.ts`).
      Chosen before any store entry existed; it can't change after publishing.
- [x] Cognito app client accepts `truenorthpass://auth` and `truenorthpass://` (`infra/lib/stack.ts`). The old
      `citizenship://` entries stay until no build uses them. Deployed to prod on 2026-12-01.
- [x] Placeholder icon, adaptive icon (with Android 13 monochrome), notification icon and splash screen, drawn from the
      brand leaf by `app/assets/brand/make-icons.py`. Replace with designed artwork when it exists.
- [x] Blocked permissions the app doesn't use: READ/WRITE_EXTERNAL_STORAGE, SYSTEM_ALERT_WINDOW.
- [x] `expo-splash-screen`, `expo-system-ui` (Android follows dark/light mode).
- [x] `app/eas.json`: development, preview (APK) and production (AAB, remote version codes, auto-increment) profiles,
      plus `ios-simulator` (unsigned iOS Simulator build without Apple credentials).
- [x] iOS Simulator build (no Apple credentials): `ios-simulator` profile, build
      `180e84a5-6bb3-49b9-a13b-6f31999d83ed`, finished 2026-12-24:
      https://expo.dev/accounts/hitechparadigm/projects/citizenship-test-prep/builds/180e84a5-6bb3-49b9-a13b-6f31999d83ed
- [x] Preview APK for install/testing (`eas build -p android --profile preview`, dev API/auth/content), build
      `bc67ccab-5c55-44ef-96b4-71e2dde2e590`, finished 2026-12-24:
      https://expo.dev/accounts/hitechparadigm/projects/citizenship-test-prep/builds/bc67ccab-5c55-44ef-96b4-71e2dde2e590

## To do

- [x] Deploy the Cognito callback change (deployed to prod 2026-12-01).
- [ ] Test hosted sign-in with `truenorthpass://auth` on the emulator (release build).
- [x] Expo account + `eas init` (links the project), then `eas env` for the `EXPO_PUBLIC_*` values in `app/.env`.
      Linked to `@hitechparadigm/citizenship-test-prep`; production and preview `EXPO_PUBLIC_API_URL`,
      `EXPO_PUBLIC_CONTENT_URL`, `EXPO_PUBLIC_AUTH_DOMAIN` and `EXPO_PUBLIC_CLIENT_ID` set in the EAS env (2026-12-24).
- [x] Production build with EAS (`eas build -p android --profile production`). EAS creates and keeps the upload key.
      Build `a57bb11e-ba15-416e-96dd-6fac0a0cc8d3` (versionCode 2) finished 2026-12-24:
      https://expo.dev/accounts/hitechparadigm/projects/citizenship-test-prep/builds/a57bb11e-ba15-416e-96dd-6fac0a0cc8d3
- [ ] RevenueCat: project, Android app `ca.truenorthpass.app`, Play product `premium_12m`, entitlement `premium`,
      webhook to `https://api.truenorthpass.ca/pay/revenuecat/webhook`; put `REVENUECAT_WEBHOOK_AUTH` in PaymentSecrets
      and `EXPO_PUBLIC_RC_ANDROID_KEY` in EAS env. Backend should ignore `environment: SANDBOX` events first.
- [ ] Google Play Console: developer account, app, store listing EN/FR, screenshots, Data safety form, content rating,
      privacy policy URL (needs `landing/legal.config.json` filled and the legal pages deployed).
- [ ] iOS: Apple Developer Program membership and App Store Connect API key, then
      `eas build -p ios --profile production` and `eas submit -p ios`. The `ios-simulator` profile builds
      without Apple credentials for local compilation checks only.
- [ ] Closed test: personal developer accounts need 12 testers for 14 days before production access.
- [ ] Designed icon to replace the placeholder.
- [x] ~~Header leaf read as `&#127809;`~~: not a bug. The emulator's UI dump shows emoji as HTML entities; screen
      readers say "maple leaf".
