# Android release (Google Play)

Shared task list for whoever works on the Android release (Kiro IDE, kiro-cli or a person).
Run `git status` and `git log` before you start, tick items when they are committed, and add a short note.

## Done

- [x] App ID `ca.truenorthpass.app` (Android and iOS) and link scheme `truenorthpass` (`app/app.json`, `app/src/lib/auth.ts`).
      Chosen before any store entry existed; it can't change after publishing.
- [x] Cognito app client accepts `truenorthpass://auth` and `truenorthpass://` (`infra/lib/stack.ts`). The old
      `citizenship://` entries stay until no build uses them. **Needs `cdk deploy`** before native sign-in works.
- [x] Placeholder icon, adaptive icon (with Android 13 monochrome), notification icon and splash screen, drawn from the
      brand leaf by `app/assets/brand/make-icons.py`. Replace with designed artwork when it exists.
- [x] Blocked permissions the app doesn't use: READ/WRITE_EXTERNAL_STORAGE, SYSTEM_ALERT_WINDOW.
- [x] `expo-splash-screen`, `expo-system-ui` (Android follows dark/light mode).
- [x] `app/eas.json`: development, preview (APK) and production (AAB, remote version codes, auto-increment) profiles.
- [x] Local release build (`cd app/android && ./gradlew assembleRelease`) runs on the emulator against the live API:
      onboarding, free test, home and the sign-in screen work. Hosted sign-in shows `redirect_mismatch` until the deploy.

## To do

- [ ] Deploy the Cognito callback change (`cd infra && npm run deploy:prod`, human approves the diff), then test sign-in on
      the emulator.
- [ ] Expo account + `eas init` (links the project), then `eas env` for the `EXPO_PUBLIC_*` values in `app/.env`.
- [ ] Production build with EAS (`eas build -p android --profile production`). EAS creates and keeps the upload key.
- [ ] RevenueCat: project, Android app `ca.truenorthpass.app`, Play product `premium_12m`, entitlement `premium`,
      webhook to `https://api.truenorthpass.ca/pay/revenuecat/webhook`; put `REVENUECAT_WEBHOOK_AUTH` in PaymentSecrets
      and `EXPO_PUBLIC_RC_ANDROID_KEY` in EAS env. Backend should ignore `environment: SANDBOX` events first.
- [ ] Google Play Console: developer account, app, store listing EN/FR, screenshots, Data safety form, content rating,
      privacy policy URL (needs `landing/legal.config.json` filled and the legal pages deployed).
- [ ] Closed test: personal developer accounts need 12 testers for 14 days before production access.
- [ ] Designed icon to replace the placeholder.
- [ ] Screen readers announce the header leaf as the literal text `&#127809;` (home and sign-in screens); fix the
      accessibility label.
