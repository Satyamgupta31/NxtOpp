# Phase 2B.5 — RBAC Critical Blocker Closure Report

**Date:** 2026-10-14  
**Decision:** **NOT READY** — real browser journeys remain unverified.

## Summary

The concurrent last-super-admin check-and-write race is closed for the current SQLite architecture. The full API suite passes on an isolated disposable database, and the shared/API builds, web typecheck, and web production build pass. OTP, password reset, and staff invitations now use the shared SMTP provider; invitation status reflects actual send success/failure, with a one-time link fallback on failure. The supplied SMTP credential was rejected by Gmail (535 EAUTH), so delivery is disabled locally until a valid app password is entered. No browser automation environment was available, so release sign-off remains pending manual UI verification.

## Confirmed findings and fixes

1. **Concurrent last-super-admin lockout — fixed and API-tested.** Three removal paths previously checked the count separately from their writes: suspending a user, changing the legacy user role, and replacing staff role assignments. The transaction now conditionally updates the existing `SUPER_ADMIN` role row as a database-backed write gate, then reloads the target and counts active super-admins inside that same transaction before applying the change. This uses SQLite transaction/write serialization across API workers rather than a process-local mutex and requires no schema migration. A failed guard transaction rolls back the mutation; denied last-admin/conflicting attempts are audited. The concurrent HTTP regression races suspension against role demotion and verifies exactly one succeeds, one fails, at least one active super-admin remains, and the rejected action has an audit event.

2. **Legacy test fixtures — corrected.** API/report tests created users with only `User.role = ADMIN`, which no longer grants permissions under explicit RBAC. Fixtures now assign the built-in ADMIN role and its permissions. This restored valid end-to-end coverage without adding a fallback permission path.

3. **Permission revocation and report-view boundaries — covered.** Tests now verify a previously authorized protected request returns 403 after direct permission revocation; a report-view-only user can read report details but cannot change report state; existing tests cover delegation denial, no ADMIN-permission restoration after role removal/disablement, and suspended-account request denial.

4. **Email functionality — implemented, credential verification blocked.** The shared SMTP provider now supports OTP verification, password reset, and staff invitations. Invitation messages link to `WEB_APP_URL`; delivery status is `SENT`, `EMAIL_DELIVERY_FAILED`, or `NO_EMAIL_PROVIDER_CONFIGURED`, never a false `QUEUED`. On failed/unconfigured delivery, the authenticated inviter receives the one-time raw token for manual sharing; successful sends do not include the token in the response. The DB stores only its hash, and audit metadata excludes it. The staff UI shows actual sent/failed state and offers copy-link fallback only when needed. HTML email content escapes inviter/link text.

   Local env files have Gmail SMTP host/port/security, sender address, and web URL set, but `EMAIL_DELIVERY_ENABLED=false` because the provided app password failed a non-sending SMTP `verify()` with `EAUTH` / response 535. No email was sent. The failed password was removed from both env files; no credential is reproduced here. Create a fresh Gmail App Password with 2-Step Verification enabled, enter it locally as `SMTP_PASS` (without spaces), and verify using the non-sending SMTP check before setting `EMAIL_DELIVERY_ENABLED=true`. Use `WEB_APP_URL` for the real deployed web origin outside local development. Until this succeeds, OTP email and invitation delivery are intentionally disabled; delivery is a launch blocker if these flows are required.

5. **Test database safety — isolated.** `services/api/tests/setup.ts` now refuses to initialize Jest against an implicit database. It requires `NXTOPP_TEST_DATABASE_URL` pointing to a database named `nxtopp-phase2b5-*` under the OS temp directory and sets the API test URL to that validated path. The run used a copied disposable clone of `services/api/prisma/test.db` in the OS temp directory; destructive test cleanup ran against the clone only. The original `test.db`, development `dev.db`, and production data were not targeted. Initial attempts to initialize a brand-new SQLite file through Prisma's schema engine failed before creating a database; no cleanup-based tests ran until the existing test DB had been copied and the isolated path was validated. No migration was applied to dev or production.

## Test and build evidence

Commands ran from the repository root in PowerShell. The test commands had `NXTOPP_TEST_DATABASE_URL` and `DATABASE_URL` set to the isolated temp clone for that process.

| Command | Result |
|---|---|
| `npm test --workspace=@nxtopp/api -- --runInBand tests/email-delivery.test.ts` | **PASS** — 1 suite, 3 tests; SMTP sends mocked |
| `npm test --workspace=@nxtopp/api -- --runInBand` | **PASS** — 20 suites, 215 tests |
| `npm run build --workspace=@nxtopp/shared` | **PASS** |
| `npm run build --workspace=@nxtopp/api` | **PASS** |
| `npx tsc --noEmit -p apps/web/tsconfig.json` | **PASS** |
| `$env:NXTOPP_API_ORIGIN='http://localhost:4000'; $env:NXTOPP_WEB_BUILD_DIR='.next-phase2b5'; npm run build --workspace=@nxtopp/web` | **PASS** — optimized build generated all 20 pages in a separate output directory, avoiding the running dev server's `.next` directory |
| `git diff --check` | Existing trailing blank-line and line-ending warnings remain in unrelated pre-existing dirty files; no unrelated formatting cleanup was applied. |

## Browser verification

No usable Playwright, Cypress, Puppeteer, or browser-control tool was available. A web production build is not browser verification. These journeys remain **pending** and must be completed in a real browser before changing the release decision:

1. Sign in as super-admin; open Roles and Staff. Assign a staff role, add a direct permission, then revoke it.
2. Keep the affected account signed in in a second browser session. Confirm the protected page/API is denied on its next request after revocation, without requiring a stale client-side permission cache to refresh first.
3. Sign in as a report-view-only staff user. Open a report detail; confirm status controls and mutation requests are unavailable/403.
4. Invite a staff address with an authorized role. Confirm the UI reports the actual delivery state; if SMTP fails, copy the one-time fallback link, accept it once, and verify it cannot be reused. Confirm no token appears in server logs or audit records.
5. Attempt restricted admin routes as a student and as a staff member lacking that permission; confirm denial. Suspend a test account and confirm its existing session is denied on its next protected request.
6. Verify a non-super-admin cannot assign or invite a role containing permissions they do not hold.

The relevant API journeys and contracts are covered by the passing API tests, but none of the above was claimed as a browser pass.

## Remaining limitations and decision

- Manual browser QA above remains unexecuted. This is the release gate preventing READY.
- SMTP email is implemented but remains unavailable until a fresh app password passes authentication; the one-time secure-link fallback is usable. Email is a blocker if OTP/reset/invitation delivery is required for the intended release.
- `opportunities.create` and `opportunities.delete` remain catalog permissions without corresponding admin UI/API actions, as noted in the Phase 2B.4 report; confirm whether these are intentionally reserved before production role configuration.
- The isolated full-suite run verifies the current API tests, not production database behavior or a multi-host deployment outside the SQLite database architecture.

**Final decision: NOT READY** until a valid SMTP app password passes authentication and the real-browser checklist is completed. Confirm whether email delivery is required for launch.
