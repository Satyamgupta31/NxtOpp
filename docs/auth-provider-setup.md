# Authentication provider setup

## Email OTP

The API uses SMTP. Copy the SMTP variables from `.env.example` into the ignored root `.env`. For Gmail, enable two-step verification, create an App Password, and set `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM`. The app password must never be committed or returned by an API route.

Run the email-verification migration explicitly for a local database:

```sh
npm run db:migrate --workspace=@nxtopp/api
```

New registrations create an unverified account and return a challenge id. The account receives a session only after `POST /api/v1/auth/verify-email` succeeds. Password reset invalidates all existing sessions.

## Google Sign-In

The mobile app uses `@react-native-google-signin/google-signin` and sends the Google ID token to `POST /api/v1/auth/google/token`. The backend verifies the token with Google's public keys, issuer, audience, expiry, stable `sub`, and verified email before using the existing session and identity-linking services. Linking uses `POST /api/v1/auth/google/link`. The older browser authorization-code + PKCE routes remain available at `GET /api/v1/auth/oauth/google/start` and `/callback`.

This repository's Android values are `applicationId org.nxtopp.app` and debug SHA-1 `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`. Create an Android OAuth client with those values, a Web OAuth client for ID-token audience configuration, and an iOS client when an iOS target and Bundle Identifier are added. Set `GOOGLE_ANDROID_CLIENT_ID`, `GOOGLE_WEB_CLIENT_ID`, and (for iOS) `GOOGLE_IOS_CLIENT_ID` in the ignored local environment. The mobile build must receive `GOOGLE_WEB_CLIENT_ID` through its build environment; it is intentionally not hardcoded. The supplied installed-client JSON is not a replacement for the Web client ID.

The Android native integration has been added and TypeScript/build checks pass. Real sign-in still requires the registered client IDs and a device/emulator with Google Play Services. No iOS project or Bundle Identifier exists in this repository, so iOS native setup remains pending.

## ORCID

The backend flow is implemented at `GET /api/v1/auth/oauth/orcid/start` and `GET /api/v1/auth/oauth/orcid/callback`. Authenticated linking uses `GET /api/v1/auth/oauth/orcid/link/start`. It requests only `openid /authenticate`, validates OAuth state and the returned ORCID iD, and does not import publications.

Live ORCID authentication still requires an ORCID application, approved redirect URI, client id/secret, API environment (sandbox or production), and the minimum identity scope approved for the product. Set `ORCID_CLIENT_ID`, `ORCID_CLIENT_SECRET`, `ORCID_REDIRECT_URI`, and `ORCID_API_BASE_URL` only after those values are registered. ORCID login/linking must remain separate from publication import.

Google and ORCID are intentionally not exposed as working buttons until provider registration, deep-link handling, state/PKCE design, and backend identity verification are configured. Never merge accounts solely because provider email addresses match.
