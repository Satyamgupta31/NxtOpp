# Phase 2B.4 — NxtOpp RBAC Release Gate Report

**Date:** 2026-10-14  
**Scope:** Independent source audit, focused regressions, builds, and HTTP route smoke checks.  
**Decision:** **NOT READY**

## 1. Executive summary

Phase 2B.3's report is not a reliable release sign-off by itself. Source inspection found three confirmed authorization/correctness defects:

1. Removing all role assignments or deactivating a user's only role could fall through to legacy User.role === ADMIN and restore the default Admin permission set.
2. A non-super-admin with role-assignment or invitation permission could assign/invite an existing custom role containing permissions the actor did not possess.
3. A report-list viewer could see the list but could not open a report's detail drawer because the detail endpoint required reports.review instead of reports.view.

The first two are fixed with regression tests. The third route guard is fixed. Self-suspension denials now create a rejected-action audit event. Focused tests, shared/API builds, web typecheck, and production web build passed.

Release remains NOT READY: the complete DB-backed API suite was not run because its setup deletes all rows from the configured test database; browser automation is unavailable; invitation SMTP dispatch is not implemented; permission-denial and concurrent last-super-admin behavior still need deeper integration verification.

## 2. Permission-to-endpoint matrix

All endpoints below are mounted under /api/v1/admin. Except GET /me/permissions, routes require the named permission(s). authenticate runs for every admin route.

Common outcomes:

- No token: 401 UNAUTHORIZED.
- Authenticated but missing permission: 403 FORBIDDEN; requirePermission writes PERMISSION_DENIED.
- Suspended account: 403 ACCOUNT_SUSPENDED from authentication.
- Revoked/invalid session: 401 INVALID_SESSION (or 401 INVALID_TOKEN for invalid tokens).
- Authorized: controller's successful 2xx response, subject to service validation/state guards.
- SUPER_ADMIN effective identity bypasses catalog permission checks. Admin APIs do not rely on frontend navigation for protection.

| Method and route | Required permission | Extra server rule / result |
|---|---|---|
| GET /me/permissions | Authenticated session only | Returns effective permissions. |
| GET /permissions | roles_permissions.view | Returns shared permission catalog. |
| GET /dashboard-stats | dashboard.view | Read-only dashboard metrics. |
| GET /users | users.view | Paginated. |
| PATCH /users/:id/status | users.suspend | Self-suspension rejected; last active super-admin suspension guarded. |
| PATCH /users/:id/role | users.edit | Assigning ADMIN/SUPER_ADMIN additionally requires staff_management.assign_roles; only SUPER_ADMIN can grant SUPER_ADMIN; last-super-admin protection applies. |
| GET /ambassadors | ambassadors.view | Read-only. |
| POST /ambassadors/:id/approve | ambassadors.approve | Role assignment synchronized transactionally. |
| POST /ambassadors/:id/revoke | ambassadors.approve | Role assignment removed transactionally. |
| GET /posts | opportunities.view | Query validated; paginated. |
| PATCH /posts/:id/status | Any of opportunities.approve, opportunities.reject, opportunities.suspend at route | Service checks the specific requested status permission before mutation. |
| GET /audit-logs | audit_logs.view | Paginated. |
| GET /reports/summary | reports.view | Read-only summary. |
| GET /reports | reports.view | Validated, paginated list. |
| GET /reports/:id | reports.view | Fixed in this task; previously required reports.review, blocking view-only detail inspection. |
| PATCH /reports/:id/status | reports.review | Lifecycle and optimistic status checks; optional opportunity override requires its own status permission. |
| POST /reports/:id/resolve | reports.resolve | Resolution note and report state validation in service. |
| GET /roles | roles_permissions.view | Read-only. |
| GET /roles/:id | roles_permissions.view | Read-only. |
| POST /roles | roles_permissions.create | Non-super-admin cannot include permissions they do not hold. |
| PATCH /roles/:id | roles_permissions.edit | Non-super-admin permission delegation constrained; system-role deletion/deactivation protections apply. |
| DELETE /roles/:id | roles_permissions.delete | System roles protected in service. |
| GET /staff | staff_management.view | Read-only. |
| GET /staff/invitations | staff_management.view | Read-only. |
| GET /staff/:userId | staff_management.view | Read-only. |
| POST /staff/invite | staff_management.invite | SUPER_ADMIN invitation restricted; custom-role permission delegation constrained by fix. |
| POST /staff/invitations/:id/revoke | staff_management.invite | Revokes pending invitation. |
| POST /staff/:userId/roles | staff_management.assign_roles | SUPER_ADMIN and last-active protections; custom-role permission delegation constrained by fix. |
| POST /staff/:userId/permissions | staff_management.manage_permissions | Actor must already hold the directly granted permission unless super-admin. |
| DELETE /staff/:userId/permissions/:permissionId | staff_management.manage_permissions | Removes direct grant; effective permissions resolve per request. |

Invitation endpoints outside the admin router: POST /api/v1/auth/invitations/accept and GET /api/v1/auth/invitations/verify are public token-based operations. The token maps to the invitation's stored email; accept input does not accept a separate email field, so a different submitted email cannot be substituted. The admin resend endpoint claimed by the Phase 2B.3 report is absent; only revoke/list/create are routed.

### Catalog and UI reconciliation

The shared catalog has 26 explicit permissions, with no wildcard permission IDs. The role editor uses the shared catalog. Navigation and route-level UI gates use permission identifiers, while API middleware checks effective server permissions.

Catalog items opportunities.create and opportunities.delete have no corresponding admin route/action in the current admin router/UI. They are selectable in role configuration but currently grant no implemented admin capability. This treatment is not documented in the UI and should be resolved before release.

## 3. Security scenarios and observed outcomes

| Scenario | Finding |
|---|---|
| Reports-only user modifies opportunities or manages staff | Route guards require distinct opportunity/staff permissions. Direct UI action visibility is coded separately. Full endpoint integration was not run. |
| Opportunity editor manages reports without report permission | Report endpoints require report-specific permissions. Full endpoint integration was not run. |
| Direct grant adds only intended permission | Permission resolution unions only stored direct grants and role grants; resolves each request. Focused revoke/empty-role regressions passed. |
| Role/grant removed | Found fallback defect restoring default ADMIN permissions when there are no active role permissions. Removed fallback; tests confirm no permission restoration when roles are removed or disabled. |
| Non-super-admin assigns a role containing an unheld permission | Confirmed defect. Added service-level permission-subset check, audit event, and regression test. |
| Non-super-admin invites a role containing an unheld permission | Confirmed defect. Added equivalent service-level check, audit event, and regression test. |
| Non-super-admin creates/edits custom role with unheld permissions | Source contains checks in create/update service paths; not independently exercised through DB-backed API in this run. |
| Non-super-admin grants SUPER_ADMIN | Source blocks this in both user-role update and staff-role assignment. DB-backed endpoint test not run in this audit. |
| System role modification | Service prevents system-role deletion and deactivation; SUPER_ADMIN permission set is retained on edits. Other system-role permission edits by a super-admin remain possible. |
| Last active super-admin removal/suspension | Count-based guards exist in status and role assignment services. Count and mutation are not one atomic lock-protected operation, so concurrent requests could race; requires a database-backed concurrency test/fix before release. |
| Invitation valid/invalid/expired/revoked/reused | Source implements hashed token lookup and status/expiry checks; existing rbac suite contains lifecycle tests, but was not run because its setup deletes all test DB rows. |
| Email mismatch | Accept schema has token/name/password only. The invitation's stored email determines the account. No separate email can be supplied to mismatch; this exact behavior has not been exercised against a live API. |
| Successful/rejected action audit | Sensitive service actions log; missing-permission middleware logs denials. Self-suspension previously produced no event; it now logs PERMISSION_DENIED with target and blocked-action reason before returning 400. DB integration not run. |

## 4. Invitation and email delivery

Invitation tokens are generated randomly and stored as SHA-256 hashes; verification checks revoked, accepted, and expired states. Acceptance performs account/assignment/invitation changes in a transaction. Session creation occurs after the transaction, so a session-creation failure can return an error after the invitation and assignments have committed; this edge is not covered by an integration test.

The local root environment sets EMAIL_DELIVERY_ENABLED=false. More importantly, the invitation service never calls the existing SMTP provider: it labels invitations QUEUED if SMTP credentials exist, although no message send is implemented. With the current local setting it reports NO_EMAIL_PROVIDER_CONFIGURED, and the UI offers a copied link. Email delivery must not be considered operational until the service actually sends and records a successful delivery.

No invitation tokens or SMTP secrets are included in this report.

## 5. Browser journeys and route smoke check

Playwright, Cypress, Puppeteer, and their project dependencies are absent. A Firefox command shim is present, but no usable automation setup was found. Therefore no real browser interactions were performed: login/session restoration, forms, permission selection, role assignment, invitation acceptance, action visibility, and responsive behavior remain unverified.

After stopping the development server before the production build and restarting it afterward, HTTP smoke checks returned 200 for:

/admin, /admin/users, /admin/opportunities, /admin/reports, /admin/roles, /admin/staff, /admin/ambassadors, /admin/audit-logs, and /auth/invitation.

These checks establish route responses only; they do not verify browser rendering, auth-gated interactions, API permissions, or the login journeys.

## 6. Fixes and files changed in this task

- services/api/src/modules/rbac/rbac.service.ts
  - Removed legacy ADMIN permission fallback after all role permissions disappear.
  - Empty explicit role assignment sets legacy primary role to USER.
  - Prevents assigning/inviting roles containing permissions a non-super-admin does not possess.
- services/api/src/modules/admin/admin.routes.ts
  - Uses reports.view for report detail reads, matching the report list/detail UI.
- services/api/src/modules/admin/admin.service.ts
  - Records rejected self-suspension attempts before returning the existing client error.
- services/api/tests/rbac.revocation.test.ts — added no-fallback regressions for removed/disabled roles.
- services/api/tests/rbac.delegation.test.ts — added role assignment and invitation permission-delegation regressions.
- services/api/tests/admin.service.test.ts — updated self-suspension audit expectation.

No unrelated files were edited for Phase 2B.4. Existing user changes remain in the worktree.

## 7. Verification results

| Command | Result | Notes |
|---|---|---|
| npm test --workspace=@nxtopp/api -- --runInBand tests/rbac.revocation.test.ts tests/rbac.delegation.test.ts tests/admin.service.test.ts tests/admin.controller.test.ts tests/admin.auth.test.ts tests/admin.navigation.test.ts | PASS, 6 suites / 41 tests | Includes new delegation/revocation tests. |
| npm run build --workspace=@nxtopp/shared | PASS | TypeScript build. |
| npm run build --workspace=@nxtopp/api | PASS | TypeScript build after changes. |
| npx tsc --noEmit -p apps/web/tsconfig.json | PASS | Web TypeScript check. |
| $env:NXTOPP_API_ORIGIN='http://localhost:4000'; npm run build --workspace=@nxtopp/web | PASS | Next.js generated all 20 pages. Dev server was stopped to avoid simultaneous writes to .next; it was restarted afterward. |
| HTTP GET smoke of 9 listed pages at localhost:3000 | PASS, all HTTP 200 | Not browser automation. |
| Full API test suite | NOT RUN | rbac.test.ts and admin.reports.test.ts call unscoped deleteMany() in beforeAll, which would erase existing test database rows. This violates the requested test-data safety. |
| Focused DB-backed API permission/invitation tests | NOT RUN | Same destructive shared test setup; no isolated test database override is available in the current harness. |
| Real browser/UI journeys | NOT RUN | No usable browser automation dependency/setup found. |

The Phase 2B.3 report's claimed 206/206 full-suite result was not independently verified. Its route matrix also lists report mutation routes and invitation resend behavior that differ from the current router.

## 8. Remaining release blockers

1. Configure an isolated disposable test database/harness and run the full API suite plus direct endpoint permission matrix without deleting shared test data.
2. Add a database-backed concurrency-safe last-super-admin guard/test.
3. Implement invitation SMTP send and truthful queued/delivered/failed status, or keep invitation delivery explicitly manual.
4. Provide browser automation and run the required real UI journeys, including role/grant changes during an active session.
5. Decide whether opportunities.create and opportunities.delete should have implementations or be unavailable in role configuration.
6. Verify invitation acceptance failure after transaction commit cannot leave ambiguous user/account state.

## Final decision

**NOT READY**

