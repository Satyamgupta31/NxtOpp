# NxtOpp Student Mobile App Product Flow and UX Specification

Status: definitive implementation specification
Scope: student React Native CLI application only
Last verified: 2026-10-09

This document separates verified current behavior from required product behavior. “Current” statements are grounded in the mobile source and student-facing Express routes inspected for this specification. “Required” statements define the implementation target. Admin and Ambassador dashboards are outside scope.

## 1. Product definition

NxtOpp helps students discover verified academic and career opportunities: internships, scholarships, research opportunities, hackathons, competitions, workshops, conferences, and fellowships. The primary experience is discovery first, with contribution and personal organization supporting that goal.

The student app must feel fast, trustworthy, and low-friction. It must never imply that an opportunity was saved, submitted, or updated before the server confirms the action.

## 2. Verified implementation baseline

### Current application structure

- [apps/mobile/App.tsx](../apps/mobile/App.tsx) owns all navigation through local state. It has no navigation library or native back-handler integration.
- [apps/mobile/src/auth/AuthContext.tsx](../apps/mobile/src/auth/AuthContext.tsx) now provides `loading`, `authenticated`, and `unauthenticated` states, login, registration, logout, and startup refresh restoration.
- [apps/mobile/src/services/secureStorage.ts](../apps/mobile/src/services/secureStorage.ts) stores the refresh token through `react-native-keychain`. The repository has an Android project but no `apps/mobile/ios` project.
- [apps/mobile/src/services/api.ts](../apps/mobile/src/services/api.ts) keeps access and refresh tokens in memory, persists rotated refresh tokens, and has single-flight refresh with one retry per request.
- Student screens currently include Login, Register, Home, Explore, Contribute, Contributions, Saved, Profile, and Discovery Detail.
- No Google Sign-In, ORCID OAuth, linked-account, OAuth callback/deep-link, or ORCID publication-import implementation was found in the inspected mobile, backend, shared, or Prisma source. “Google” references in seed/test opportunity content are not authentication support.
- No Google Sign-In, ORCID OAuth, linked-account, OAuth callback/deep-link, or ORCID publication-import implementation was found in the inspected mobile, backend, shared, or Prisma source.

### Current navigation constraints

```text
App
├── AuthProvider
│   ├── loading          → session restoration screen
│   ├── unauthenticated  → Login ↔ Register
│   └── authenticated    → student shell
│       ├── Home
│       ├── Explore
│       ├── Contribute
│       ├── Saved
│       └── Profile
│           └── Contributions (currently reachable after submission only)
└── DiscoveryDetail (local selectedPostId overlay)
```

Required product navigation is:

```text
Launch
 ├─ restoring session ── valid session ── Student shell
 │                                      ├─ Home
 │                                      ├─ Explore
 │                                      ├─ Contribute
 │                                      ├─ Saved
 │                                      └─ Profile ── My Contributions
 └─ no/invalid session ── Login ↔ Register

Home / Explore / Saved / Contributions ── tap opportunity ── Detail
Detail ── back ── originating screen
Detail ── official link ── external browser
```

The five bottom tabs are Home, Explore, Contribute, Saved, and Profile. The visible label should be “Contribute”, not “Submit”, unless product design explicitly approves the shorter label. My Contributions belongs inside Profile and may additionally be offered after a successful contribution.

## 3. Shared experience rules

### Authentication

Every student screen and every student mutation requires an authenticated session. Public discovery endpoints exist on the backend, but the mobile product shell is authenticated by design.

The access token remains in memory. The refresh token is stored only in Keychain/Keystore-backed storage. It must never be logged, placed in query parameters, or stored in AsyncStorage/plain preferences.

### Request lifecycle

Every server-backed screen supports these states:

1. Initial loading: skeleton or compact loading placeholder that preserves page structure.
2. Loaded: content or an explicit empty state.
3. Action pending: disable only the action being submitted and show progress on that action.
4. Error: explain what failed, preserve safe existing content when possible, and provide Retry.
5. Offline/network failure: identify connectivity as the likely cause without exposing implementation details.

API-level `{ success: false, error }` responses must be handled as errors; screens must not silently convert them into empty lists.

### Interaction safety

- Do not optimistically change save state or remove saved items before a successful response.
- Disable submit/save/report/logout actions while the same action is pending.
- Prevent duplicate contribution requests with a single submission lock.
- Keep refresh single-flight. A request that receives 401 may wait for the shared refresh promise and retry once; it must never recursively refresh.
- Preserve form input after recoverable network or validation errors.

### Accessibility and touch targets

- Every icon-only action has an accessible label and state, such as “Save opportunity” or “Remove from saved”.
- Every button has an accessibility role and a visible label.
- Interactive controls use at least a 44 × 44 pt hit area, including save/report icons and tab items.
- Error text is associated with the relevant field where possible and announced for form submissions.
- Color is never the only indicator of status; status badges include text.
- Support dynamic text sizing without clipping titles, deadlines, or buttons.

### Visual system

- Use the existing navy/teal/white visual language from `src/theme/colors.ts`.
- Use one type scale for screen titles, section headings, body text, labels, and helper text.
- Use consistent 8 pt spacing increments, card radii, border colors, and button heights.
- Use skeletons for feed/detail/list loading; use inline spinners for mutations.
- Preserve the verified/trust language, but do not imply NxtOpp guarantees an opportunity beyond the backend verification data.

### Dedicated visual and interaction specification

The first release should improve the existing screens incrementally through reusable primitives rather than a risky visual rewrite.

#### Design tokens

- Brand: navy for trust and primary headers; teal for primary action and active emphasis; white and slate neutrals for surfaces and text.
- Semantic colors: success green, warning amber, error red, and informational blue. Every semantic state also has a text label.
- Typography: one readable sans-serif family; screen title, section title, body, label, helper, caption, and status styles defined centrally.
- Spacing: 8 pt base grid, with consistent 8/12/16/24/32 pt layout steps.
- Surfaces: white cards on a very light neutral background, 1 px borders, restrained elevation, and consistent 10–12 pt radii.
- Controls: minimum 48 pt visual height for primary buttons and inputs; at least 44 × 44 pt touch area for every interactive target.

#### Shell and safe areas

- Respect Android status/navigation bars and safe-area insets.
- Keep the five-tab bar fixed only inside the authenticated shell.
- Do not allow keyboard-open forms to hide the primary action; use keyboard-aware scrolling and a reliable dismiss action.
- Avoid horizontal clipping on small screens and support dynamic text sizes.

#### Reusable components

The expected future component layer includes `ScreenHeader`, `PrimaryButton`, `SecondaryButton`, `TextField`, `StatusBadge`, `OpportunityCard`, `SkeletonBlock`, `EmptyState`, `ErrorState`, `RetryButton`, and `ConfirmAction`. Existing screen-specific styles should migrate incrementally as each screen is corrected.

#### Motion and feedback

- Use short, restrained transitions for screen entry and list updates.
- Use inline spinners for mutations and skeletons for initial content loading.
- Never animate an optimistic save, submission, import, or profile update before server confirmation.
- Use a visible confirmation message after successful mutations and preserve the user’s context.

## 4. Student journey

### 4.1 App launch and session restoration

#### Required flow

1. Mount `AuthProvider`.
2. Show a non-blank restoring-session state.
3. Read the refresh token from secure storage.
4. If none exists, transition to Login.
5. If one exists, call `POST /api/v1/auth/refresh` with `{ refreshToken }`.
6. On success, store the rotated refresh token, keep the new access token in memory, set the returned user, and enter the student shell.
7. On expired, revoked, reused, malformed, or otherwise rejected refresh token, clear secure storage and enter Login with a safe message.
8. On network failure, enter Login with a retry/sign-in path; do not remain indefinitely in loading.

#### Verified current behavior

`AuthContext` performs steps 1–7 and renders “Restoring your session…” while loading. `api.ts` also persists rotated refresh tokens and clears tokens on refresh failure. The current provider does not expose an explicit restore retry action, and the repository has no iOS native target to run CocoaPods against.

#### Acceptance behavior

The user must see either the authenticated shell or a usable auth screen after restoration resolves. No student content may flash before authentication is known.

### 4.2 Login, registration, and logout

#### Login

Purpose: authenticate an existing student.

Entry points: app launch without a valid session, logout, expired session, and the Register screen link.

Fields: email and password.

Client validation:

- Trim and lowercase email.
- Require a valid email shape.
- Require a non-empty password.

API: `POST /api/v1/auth/login` with `{ email, password }`.

Success response: `{ success: true, data: { accessToken, refreshToken, user } }` for mobile clients.

Success behavior: securely store the refresh token, retain access token in memory, set the user, and enter Home.

Failure behavior: show backend messages for invalid credentials, suspended account, validation, or network failure without exposing tokens or passwords.

#### Registration

Purpose: create a student account and begin a session.

Entry points: Login screen.

Fields: name, email, password, confirm password.

Client validation must match [packages/shared/src/schemas.ts](../packages/shared/src/schemas.ts): name 2–100 characters; valid email; password at least 8 characters with one uppercase letter and one number; confirmation must match.

API: `POST /api/v1/auth/register` with `{ name, email, password }`.

Success response: the same auth envelope containing user, access token, and refresh token. The backend creates a `USER` with an initial profile and active status.

Failure behavior: show duplicate-email, validation, and network errors while preserving entered fields except passwords if product security policy requires clearing them.

#### Logout

Entry points: Profile account actions and forced session invalidation.

API: `POST /api/v1/auth/logout` with `{ refreshToken }`. The endpoint is intentionally idempotent.

Required behavior:

1. Immediately transition the UI to unauthenticated.
2. Attempt server revocation.
3. Always clear memory tokens and secure storage, even if the network fails.
4. Return to Login.

The app must not display a server error that prevents local logout.

### 4.3 First-time entry, onboarding & profile personalization

First-time authenticated students with an incomplete academic profile are automatically routed to the **Profile Setup (Onboarding)** journey. Returning students with a completed profile land directly on **Home**.

#### 1. Setup Status Detection & Routing
- Evaluated from persisted server-side data via `isProfileSetupComplete(user)`.
- Incomplete profile: newly registered student where `degree == null`, `department == null`, and `skills` is empty.
- Completed profile: student has supplied their academic identity (`degree` or `department`) and selected skills/interests.
- If a student exits midway, an encrypted local draft in Keychain storage (`org.nxtopp.student.onboarding-draft.${userId}`) preserves all inputs and resumes on the exact step on next launch.
- On completion, `MobileApi.updateProfile` (`PATCH /api/v1/me`) persists the profile, clears the draft, updates the active user in `AuthContext`, and transitions to the Student Shell on Home.
- Never flashes Login while session restoration or profile status is resolving.

#### 2. The 7-Step Setup Journey
1. **Welcome & Roadmap**: Greets student by name, highlights personalized discovery value, and provides a clear 3-minute roadmap.
2. **Academic Identity**: Autocompletes verified institutions from `GET /api/v1/institutions` (with custom fallback), collects degree program, department/major, study stage/year, optional semester, graduation year, and city/location.
3. **Skills & Capabilities**: Multi-select chips across 9 curated domains (Programming, AI/ML, Research, Design, Business, Finance, Hardware, Leadership, Science) with live search and custom skill entry.
4. **Interests & Career Goals**: Multi-select opportunity types (Internships, Research, Hackathons, Scholarships, etc.) and career focus areas (Software Engineering, AI/ML, Academic Research, Product Design, etc.).
5. **Discovery Preferences**: Preferred participation modes (Online/Remote, In-Person, Hybrid) and geographical mobility preferences.
6. **Learning Goals & Bio**: Goal tags (e.g. "Publish first research paper", "Win a hackathon") and a short student bio (up to 500 characters).
7. **Review & Confirmation**: Structured summary cards with section Edit links, duplicate-submit guard with progress indicator, and single-flight `PATCH /api/v1/me` save.

### 4.4 Home feed and categories

Purpose: provide a fast, curated entry point to approved opportunities.

Current entry point: Home tab and post-auth default.

Current content:

- Search field that routes to Explore with `initialSearch`.
- Category chips loaded from the categories endpoint.
- Featured opportunities selected from the first posts response where `isFeatured` is true.
- Recently Verified list using the same first response.
- Pull-to-refresh.

API mapping:

- `GET /api/v1/posts?limit=10`
- `GET /api/v1/categories`
- Post response: `PaginatedResponse<DiscoveryPostDto>` with `data` and `meta`.
- Category response: `{ success, data: CategoryDto[] }`.

Required behavior:

- Category chip selection routes to Explore with `categoryId`.
- The selected category must be visually accurate; “All” is active only when no category is selected.
- Cards navigate to Detail.
- Save controls may appear on cards only when their request state is implemented correctly; otherwise save is a Detail action.

Current limitations: Home does not show a dedicated error or zero-result state, does not expose card save actions, and silently leaves stale content when an API response is unsuccessful.

### 4.5 Explore search, filters, pagination, and reset

Purpose: search and narrow approved opportunities.

Entry points: Explore tab, Home search, Home category chip, Saved empty state, and Home “See all/View all”.

Supported query fields from the shared/backend contract:

| Query | Type | Product use |
|---|---|---|
| `page` | number, minimum 1 | Page cursor/index |
| `limit` | number, 1–50 | Page size |
| `search` | string | Title, description, organizer, and tags search |
| `type` | `PostType` | Opportunity type filter |
| `categoryId` | UUID | Category filter |
| `mode` | `PostMode` | Online, in-person, hybrid filter |
| `location` | string | Location filter supported by backend schema/service |
| `verifiedOnly` | boolean | Defaults true in query schema |

Verified implementation:
- Search input with clear button (✕) and submit-to-search interaction.
- Opportunity type filter pills (Fellowships, Hackathons, Research, Internships, Workshops, Conferences, Scholarships).
- Mode filter pills (Online, In-Person, Hybrid) using `PostMode` contract.
- Category route input and active category chip with one-tap removal.
- Reliable pagination starting at page 1 using backend metadata (`meta.totalPages`, `meta.total`).
- Load More action appending unique opportunities with duplicate ID deduplication.
- Footer loading indicator, end-of-results indicator, and pagination error state with Retry action.
- Pull-to-refresh reloading page 1 and replacing the existing result set.
- Reset All Filters action clearing search, type, mode, and category, and fetching the unfiltered page 1.
- Initial load failure view with Retry action preserving current query state.
- Query identity ref protecting against out-of-order/stale responses.
- Real-time cross-screen bookmark state synchronization via `SavedEvents`.

### 4.6 Opportunity details

Purpose: provide enough verified information for a student to decide whether to visit the official source.

Entry points: cards from Home, Explore, Saved, Contributions, and any future deep link.

Current content from `DiscoveryPostDto`:

- title, type, organizer, mode, location
- deadline and event date where present
- eligibility, description, tags, category
- verification badge, ambassador name, verification date, and notes where present
- official source URL
- save and report actions
- platform disclaimer

API: `GET /api/v1/posts/:id`, optionally authenticated. Approved posts are public; non-approved posts are available only to the author or moderator according to backend rules.

#### Official source link

Current behavior: uses React Native `Linking.openURL(post.sourceUrl)`. This is supported and must remain clearly labeled as an external website. Failure shows an alert.

#### Save/unsave

APIs:

- `POST /api/v1/posts/:id/save`
- `DELETE /api/v1/posts/:id/save`

Both require authentication. The backend uses an idempotent upsert for save and ignores missing unsaves.

Required behavior: initialize from `post.isSaved`, disable the action while pending, update the label only after a successful response, and show an actionable error on failure.

Verified current limitation: Detail initializes `isSaved` to false but does not copy `post.isSaved`, so an already-saved opportunity can be saved again rather than toggled.

#### Share

No share endpoint, share service, or native share action is currently present. Share is therefore a future feature, not a current capability. When implemented, it should use the OS share sheet and share the official URL plus title; it must not be represented as implemented in this release.

#### Report

Current API: `POST /api/v1/posts/:id/report` with `{ reason, description }`. Supported reasons come from `ReportReason`; description is 5–1000 characters.

Required behavior: present a reason selector and description field, validate before submit, prevent duplicates while pending, confirm success, and keep the detail screen usable after submission.

Current UI has a report description field and a default reason but does not render a reason selector, so the reason remains fixed unless the implementation is expanded.

### 4.7 Saved opportunities

Purpose: let students return to opportunities they intentionally bookmarked.

Entry point: Saved tab and Explore from the empty-state action.

API: `GET /api/v1/me/saved`, authenticated. The backend returns an array of `{ savedAt, post }`, with `post.isSaved: true`.

Verified implementation:
- Loads server-confirmed saved opportunities from `GET /api/v1/me/saved`.
- Server-confirmed unsaving: only removes card from the visible list after confirmed success.
- In-flight pending lock (`pendingUnsaveIds`) preventing duplicate taps and displaying a local removal spinner.
- Error handling on failed unsave: card remains visible with state preserved, alerting user with actionable message.
- Initial loading error state with Retry action (does not silently display an empty state on failure).
- Pull-to-refresh with `RefreshControl` updating server state without clearing valid content on network errors.
- Real-time cross-screen synchronization via `SavedEvents` across Explore, Saved, Home, and Opportunity Detail.
- Empty state with direct "Explore Discoveries" CTA button navigating to Explore.

### 4.8 Contribution

Purpose: allow a student to submit a discovery for review by the verification workflow.

Entry point: Contribute bottom tab.

Supported fields from `discoveryPostSchema`:

| Field | Required | Rules |
|---|---:|---|
| `title` | yes | 5–200 characters |
| `type` | yes | `PostType` enum |
| `description` | yes | 20–5000 characters |
| `organizer` | yes | 2–150 characters |
| `sourceUrl` | yes | valid URL |
| `sourceType` | no | string or null |
| `location` | no | max 150 characters |
| `mode` | no | `ONLINE`, `IN_PERSON`, `HYBRID`; defaults online |
| `deadline` | no | ISO datetime |
| `eventDate` | no | ISO datetime |
| `eligibility` | no | max 1000 characters |
| `tags` | no | string array |
| `imageUrl` | no | valid URL |
| `categoryId` | no | UUID |

API: `POST /api/v1/posts`, authenticated.

Success response: `{ success: true, data: DiscoveryPostDto, duplicateWarning? }`. The backend stores the post as `PENDING_REVIEW` and may return a duplicate warning containing candidates, score, reasons, and message. A warning does not currently block submission.

Required behavior:

1. Validate field-level constraints before making the request.
2. Convert date input to valid ISO only after confirming it is a real date.
3. Disable the submit action while pending.
4. Show duplicate feedback without claiming that submission was rejected.
5. On success, show the pending-review confirmation and offer My Contributions.
6. Clear the form only after confirmed success and explicit user acknowledgement, or provide a clearly defined reset action.
7. On failure, preserve inputs and show field/API/network feedback.

Current implementation validates only four non-empty fields, performs date conversion that can throw for invalid input, and does not expose category selection. The server remains the source of truth for full validation.

### 4.9 My Contributions and status tracking

Purpose: show what the student submitted and the current review status.

Required entry points: Profile → My Contributions, plus the post-submission shortcut.

Current entry point: only the successful contribution alert navigates to the hidden Contributions screen. It is not present in the bottom tabs or Profile.

API: `GET /api/v1/me/submissions`, authenticated. Response data is `DiscoveryPostDto[]` including status, verification, and review data where available.

Statuses to display:

- `PENDING_REVIEW`: submitted and awaiting review.
- `CHANGES_REQUESTED`: action required; expose Edit & Resubmit.
- `APPROVED`: verified/published; expose View Live.
- `REJECTED`: rejected; explain status if review comments are available.
- Other backend statuses should have a safe neutral label rather than crashing.

Resubmission API: `PATCH /api/v1/posts/:id` with a partial `DiscoveryPostDto` payload. For a user-owned post, backend editing is allowed for `DRAFT`, `CHANGES_REQUESTED`, and `PENDING_REVIEW`; a `CHANGES_REQUESTED` post returns to `PENDING_REVIEW` after update.

Current limitation: the mobile resubmission form edits only description, while the API supports partial updates to more fields. The product should expose only fields needed by the review feedback until a complete edit experience is designed.

### 4.10 Requested changes and resubmission

Entry: a `CHANGES_REQUESTED` contribution card.

Flow:

1. Show the post status and latest review feedback if available.
2. Open an edit form prefilled with the current values.
3. Validate changed fields using the same shared schema rules.
4. Submit `PATCH /api/v1/posts/:id` once.
5. On success, update the card to `PENDING_REVIEW` and confirm resubmission.
6. On failure, preserve edits and allow retry.

There is no separate endpoint for “resubmit”; the status transition is performed by the existing PATCH behavior.

### 4.11 Profile viewing, editing, and account actions

Purpose: give the student control over identity, profile context, contributions, and session.

Entry: Profile tab.

Verified behavior:
- Displays full student identity header (name, avatar initial, email, role badge, campus verification badge).
- Dedicated Academic Credentials card showing college/institution, degree, department/major, year/stage, and campus location.
- Skills card rendering interactive pills for all user skills.
- Interests & Career Focus card showing selected opportunity types and career directions.
- About Me / Elevator pitch card displaying the student's bio/statement.
- Edit Profile button opens an interactive modal allowing students to update name, institution, degree, department, year, location, skills, and bio.
- Profile update API: `PATCH /api/v1/me`, authenticated, validated against `updateProfileSchema` (with optional `name`).
- Save uses a guarded single-flight PATCH request with pre-submit schema validation and inline error handling. On error, edits are preserved in the form.
- Confirmed success updates both local state and the `AuthContext` user without logging out.
- Profile links directly to My Contributions, navigating to `Contributions` and returning to `Profile` on back.
- Pull-to-refresh with `RefreshControl` allows students to reload their profile from the server.
- Initial load connection failure displays dedicated error view with Retry action.
- Logout is guarded against repeated double taps, effective immediately locally to clear credentials and in-memory state, and attempts server revocation.

### 4.12 Linked accounts and authentication settings

Purpose: show the student which authentication methods are linked and provide explicit, secure account-management actions.

Current status: not implemented. No linked-account model, provider identity fields, API routes, OAuth service, or mobile UI was found.

Required future UI under Profile:

- A Linked Accounts section with Email/Password, Google, and ORCID status.
- Link action for an unlinked provider.
- Unlink action for a linked provider, with confirmation and re-authentication where required.
- Provider errors, cancellation, pending state, conflict state, revoked authorization, and retry.
- Clear explanation that linking is to the existing NxtOpp account, not automatic account merging.

Security requirements:

- Never link solely because provider and NxtOpp emails match.
- Require an authenticated NxtOpp session and explicit confirmation.
- Verify provider identity on the backend and enforce unique provider subject/issuer identity.
- Do not allow unlinking the last usable authentication method.
- Do not expose provider tokens to the mobile UI or logs.

### 4.13 Google Sign-In

Current status: future/unverified. The repository has no Google SDK dependency, Google auth route, OAuth callback, provider configuration, or account-link model. Occurrences of “Google” are opportunity content, not authentication support.

Required future flow:

1. Student taps Continue with Google or Link Google.
2. Backend/mobile initiates an authorization-code flow using a registered mobile client and PKCE where supported.
3. Redirect/deep link returns an authorization code and state, never an access token in a URL.
4. Backend validates code exchange, issuer, audience, subject, expiration, nonce/state as applicable, and configured client identity.
5. Backend either signs in the already-linked NxtOpp account or completes an explicitly confirmed link flow.
6. Mobile stores only the NxtOpp refresh token through the existing secure-storage architecture.

Required states: provider launch, user cancellation, browser/SDK failure, invalid state, expired code, duplicate provider identity, account conflict, pending, success, and retry.

External prerequisites: Google Cloud project, Android package/SHA-1 or SHA-256 registration, OAuth client IDs, redirect URI/deep-link design, production and development configuration, backend secret storage, and official Google Identity documentation review. iOS client registration remains deferred until an iOS project exists.

### 4.14 ORCID authentication and account linking

Current status: future/unverified. No ORCID OAuth route, scope configuration, provider identity storage, mobile OAuth client, or deep-link handling exists.

ORCID login/link must be separate from publication import. The authorization scope must be the minimum required for identity; publication scopes are not implied by signing in.

Required security flow:

- Use authorization code flow with state and PKCE when supported and appropriate.
- Validate the returned issuer, subject/ORCID iD, state, code expiration, redirect URI, and configured client.
- Complete linking only after authenticating the existing NxtOpp account and confirming the action.
- Enforce a unique provider identity constraint across users.
- Treat revoked authorization as a recoverable disconnected state, not as an account merge.

External prerequisites: ORCID application registration, member/public API decision, approved redirect URIs, client credentials and secret management, exact scopes, rate limits, API version, official OAuth documentation, and a decision on whether ORCID is available in development. None are verified in this repository.

### 4.15 ORCID publication import

Current status: future/unverified and separate from ORCID login/linking. No publication model, import endpoint, mapping, job/progress mechanism, or mobile screen exists. The current `DiscoveryPost` model represents opportunities, not publications; publication records must not be stored as opportunities without an approved product/data design.

Required user-initiated flow:

1. Profile → ORCID Publications → Import Publications.
2. Explain requested permission, source, and what will be stored before authorization.
3. Authorize only the minimum ORCID scope needed for the approved import.
4. Retrieve only records available under that authorization.
5. Show a review preview with title, authors, venue, date, DOI or stable identifier, provenance, and any fields that cannot be mapped.
6. Detect duplicates using DOI or another stable identifier where available; use conservative review when no identifier exists.
7. Require explicit confirmation before creating or updating NxtOpp records.
8. Show progress, partial success, per-record failures, retry, rate-limit handling, and a meaningful no-publications state.
9. Preserve attribution and source provenance.
10. Allow disconnect/revoke and explain whether prior imported records remain.

External prerequisites: official ORCID API capability/scope verification, publication record availability, rate limits, data-retention decision, approved database schema/API contract, duplicate policy, and privacy/legal review. No import capability should be presented as available until those prerequisites are resolved.

## 5. Screen-by-screen specification

### Auth restoration screen

- Purpose: communicate that a stored session is being checked.
- Entry: every app launch while auth status is `loading`.
- Content: brand, progress indicator, “Restoring your session…” message.
- Actions: no destructive action; if restoration exceeds the defined timeout, show Retry and Sign in.
- Backend: secure storage read, then `POST /auth/refresh` when a token exists.
- States: restoring, restored, no session, invalid session, network failure.
- Auth: not yet established.
- Accessibility: progress indicator has a label; no blank screen.

### Login screen

- Purpose: authenticate a student.
- Entry: unauthenticated launch, logout, expired/revoked session.
- Content: email, password, validation/error region, Sign in, Create account.
- Actions: submit once, switch to Register.
- Navigation: successful login → Home; Register link → Register.
- Endpoint: `POST /auth/login`.
- Loading: button spinner and disabled submit.
- Empty: not applicable.
- Error: field validation, invalid credentials, suspended account, network, retry.
- Accessibility: labels, secure password field, 44 pt minimum controls.

### Register screen

- Purpose: create a student account.
- Entry: Login → Create account.
- Content: name, email, password, confirmation, validation/error region, Create account, Sign in.
- Endpoint: `POST /auth/register`.
- Success: authenticated Home.
- Errors: duplicate email, validation, network.
- Duplicate submit: disabled button while pending.

### Student shell and bottom navigation

- Purpose: stable access to the five core destinations.
- Tabs: Home, Explore, Contribute, Saved, Profile.
- Current implementation: local state and `TouchableOpacity`; no stack.
- Required: active tab state, accessible labels, consistent reset rules, no tab bar over auth screens, and protected rendering.
- Back: detail returns to the originating screen; root tab back behavior follows Android conventions without unexpectedly exiting on the first press unless that is the platform default.

### Home screen

- Purpose: discovery feed and entry search.
- Endpoints: `GET /posts`, `GET /categories`.
- Primary actions: search, category, open opportunity.
- Secondary: refresh, see all.
- Required states: skeleton, loaded, no approved opportunities, partial category failure, feed failure, retry.

### Explore screen

- Purpose: search, filter, paginate, and reset approved discoveries.
- Endpoint: `GET /posts` with query parameters.
- Primary action: submit search/filter.
- Secondary: reset, load more, open detail.
- Required states: initial, filtering, appending, empty, error with retry, offline.

### Opportunity detail screen

- Purpose: decision-ready opportunity information and trust context.
- Endpoint: `GET /posts/:id`.
- Actions: official URL, save/unsave, report, back.
- Share: future feature; no current backend/native support.
- Required states: loading, loaded, not found/not public, save pending/success/failure, report pending/success/failure.

### Contribute screen

- Purpose: submit a new opportunity.
- Endpoint: `POST /posts`.
- Primary action: Submit for verification.
- Secondary: field selection and reset after success.
- Required states: pristine, invalid, submitting, duplicate warning, success, API/network failure.

### Saved screen

- Purpose: manage saved opportunities.
- Endpoint: `GET /me/saved`; unsave through `DELETE /posts/:id/save`.
- Primary action: open detail; secondary: remove, refresh, Explore empty-state CTA.
- Required states: skeleton, loaded, empty, unsave pending/success/failure, list failure/retry.

### Profile screen

- Purpose: identity, profile, My Contributions, and account controls.
- Endpoint: `GET /me`; future edit uses `PATCH /me`.
- Primary actions: Edit profile, My Contributions, Log out.
- Required states: loading, loaded, profile error/retry, save pending/success/failure, logout pending/local completion.

### My Contributions screen

- Purpose: review status tracking and requested-change workflow.
- Endpoint: `GET /me/submissions`; resubmit through `PATCH /posts/:id`.
- Primary actions: open approved post, edit/resubmit requested changes.
- Required states: loading, submissions, empty, list error/retry, edit pending/success/failure.

### Linked Accounts and ORCID import screens (future)

- Linked Accounts is a Profile subsection, not a bottom tab. It requires backend provider-identity contracts before UI implementation.
- Google and ORCID auth screens must use a browser/native provider surface and return through a verified deep link; no current route or native configuration supports this.
- ORCID import requires separate consent, preview, duplicate review, confirmation, progress, partial-failure, and disconnect screens. It must not reuse the opportunity contribution form.
- Until the contracts exist, these screens are documented future work and must not appear as clickable implemented actions.

## 6. API contract map

| Mobile capability | Method and path | Auth | Request | Response/use |
|---|---|---:|---|---|
| Register | `POST /api/v1/auth/register` | no | `name,email,password` | Auth envelope |
| Login | `POST /api/v1/auth/login` | no | `email,password` | Auth envelope |
| Restore/rotate session | `POST /api/v1/auth/refresh` | refresh token body | `refreshToken` | Rotated auth envelope |
| Logout | `POST /api/v1/auth/logout` | refresh token body | `refreshToken` | `{ message }` |
| Current user | `GET /api/v1/me` | yes | none | `UserDto` with `ProfileDto` |
| Update profile | `PATCH /api/v1/me` | yes | `updateProfileSchema` | Updated `UserDto` |
| Feed/search | `GET /api/v1/posts` | optional | query schema | `PaginatedResponse<DiscoveryPostDto>` |
| Detail | `GET /api/v1/posts/:id` | optional | id | `DiscoveryPostDto` |
| Categories | `GET /api/v1/categories` | no | none | `CategoryDto[]` |
| Save | `POST /api/v1/posts/:id/save` | yes | none | success/data response |
| Unsave | `DELETE /api/v1/posts/:id/save` | yes | none | success/data response |
| Saved list | `GET /api/v1/me/saved` | yes | none | `{ savedAt, post }[]` |
| Submit | `POST /api/v1/posts` | yes | `discoveryPostSchema` | post plus optional duplicate warning |
| My submissions | `GET /api/v1/me/submissions` | yes | none | `DiscoveryPostDto[]` |
| Resubmit/update | `PATCH /api/v1/posts/:id` | yes | partial discovery post | updated post |
| Report | `POST /api/v1/posts/:id/report` | yes | reason and description | report object |

The shared response envelope is `{ success, data?, meta?, error?, duplicateWarning? }`. HTTP status and `error.code` must both be considered. Auth refresh must handle 401 once and then transition the provider to unauthenticated when refresh fails.

### Contract gaps for future providers and import

No current mobile or backend contract exists for:

- Google authorization start/callback, provider identity lookup, or provider account linking.
- ORCID authorization start/callback, identity verification, provider linking, or revocation.
- Linked authentication methods, provider subject/issuer uniqueness, or last-method protection.
- ORCID publication retrieval, preview, import confirmation, progress, duplicate review, provenance, or disconnect.
- Native deep links, redirect URIs, PKCE/state exchange, or provider credential configuration.

These require an approved identity/data model, routes, validation schemas, Prisma migration design, environment variables, provider registrations, and security review before implementation. They are not inferred from the existing email/password contract.

## 7. Initial product decisions

- Email/password login remains available.
- Google and ORCID are optional future sign-in/linking methods, not current capabilities.
- ORCID publication import is optional and separately authorized from ORCID login.
- The five bottom tabs remain Home, Explore, Contribute, Saved, and Profile.
- My Contributions is reachable through Profile and the post-submission shortcut.
- Admin and Ambassador dashboards remain out of scope.
- Save controls remain on Opportunity Detail for the first release unless safe card-level behavior is implemented and verified.
- Mode/location filters and native sharing are not release blockers.
- iOS native build verification is deferred until an iOS project exists.
- Secure token storage and session handling must not be weakened.
- Premium UI, accessibility, and complete screen states are release requirements.
- Existing working features must be preserved through incremental changes.

## 8. Edge-case behavior

### Expired or revoked access session

- First protected request receives 401.
- One shared refresh request is made.
- On refresh success, retry the original request once with the new access token.
- On refresh failure, clear memory and secure refresh credentials, show Login, and do not retry again.

### Network failure

- Never show a successful mutation state.
- Preserve existing list/detail/form data where safe.
- Show Retry and an offline/network explanation.
- Logout still clears local auth immediately.

### Empty data

- Home: explain that no verified opportunities are available and link to Explore/Retry.
- Explore: explain that filters/search returned no matches and offer Reset.
- Saved: explain how to save from Detail and link to Explore.
- Contributions: explain how to submit and link to Contribute.

### Android back

Required priority:

1. Close an open report/edit overlay.
2. From Detail, return to the screen that opened it.
3. From a nested Profile destination, return to Profile.
4. On a root tab, follow the standard Android exit/background behavior; do not silently switch tabs.

The current hand-written navigation model cannot reliably provide this stack behavior and should be replaced or extended before declaring the flow complete.

### Unsupported actions

Share, password reset, account deletion, profile avatar upload, and ambassador application are not part of the current student mobile capability set. They must remain future items unless matching mobile/API contracts are explicitly added.

## 9. Dependency-aware implementation backlog

### P0 — Auth and API correctness

#### 1. Formalize authenticated navigation state

Scope: replace the implicit `selectedPostId/currentTab` navigation contract with a typed student shell and a back stack or navigation library integration. Keep the five-tab product architecture and Profile → My Contributions.

Files: `apps/mobile/App.tsx`, new navigation modules under `apps/mobile/src/navigation/`.

Acceptance criteria:

- Auth screens never render the tab bar.
- Authenticated screens cannot render while auth status is unknown or unauthenticated.
- Detail returns to its origin.
- Profile opens My Contributions.
- Android back behavior follows the priority defined above.

Safe verification: mobile TypeScript check; navigation unit tests using mocked screens; manual Android back smoke test.

#### 2. Harden auth response and restore error handling

Scope: make API-level failures explicit and give restoration a retry path without exposing credentials.

Files: `apps/mobile/src/auth/AuthContext.tsx`, `apps/mobile/src/services/api.ts`, `apps/mobile/src/screens/LoginScreen.tsx`, `apps/mobile/src/screens/RegisterScreen.tsx`.

Acceptance criteria:

- Invalid refresh, revoked refresh, and network failure each resolve out of loading.
- Refresh remains single-flight and retries an original request at most once.
- Login/register show validation, backend, and network errors consistently.
- No token/password logging exists.

Safe verification: auth state tests; existing mobile refresh tests; mock fetch tests for failed restore and retry.

#### 3. Verify native secure-storage integration

Scope: confirm Android autolinking and document iOS setup once an iOS project exists. Do not add an insecure fallback.

Files: `apps/mobile/package.json`, `apps/mobile/src/services/secureStorage.ts`, Android project; future `apps/mobile/ios/Podfile` when created.

Acceptance criteria:

- Refresh token survives Android process restart through Keychain/Keystore-backed storage.
- Logout removes it.
- No AsyncStorage/plain preference usage.
- iOS build instructions are documented or verified once an iOS target is available.

Safe verification: Android debug build/install; mocked keychain unit tests; no database operation required.

### P1 — Discovery correctness

#### 4. Normalize API error handling across screens

Scope: add explicit screen error state and Retry to Home, Explore, Saved, Detail, Contributions, and Profile.

Files: all files under `apps/mobile/src/screens/` listed above; `apps/mobile/src/services/api.ts`.

Acceptance criteria: unsuccessful API envelopes do not become empty success states; retry preserves relevant filters/forms.

Safe verification: mocked success/error/network tests per screen.

#### 5. Complete Explore pagination and reset

Scope: append pages using `meta.page` and `meta.totalPages`, add reset, and expose supported mode/location filters only if the UI can represent them clearly.

Files: `ExploreScreen.tsx`, `api.ts`.

Acceptance criteria: no duplicate pages, no request beyond `totalPages`, filter changes reset to page 1, reset clears all filters.

Safe verification: mocked paginated responses and TypeScript check.

#### 6. Correct save-state propagation

Scope: initialize Detail from `post.isSaved`, guard save/unsave actions, and decide whether Home/Explore card save is included in the first release.

Files: `DiscoveryDetailScreen.tsx`, `DiscoveryCard.tsx`, `SavedScreen.tsx`, `HomeScreen.tsx`, `ExploreScreen.tsx`.

Acceptance criteria: confirmed server response is the only source of visible save-state changes; failed unsave leaves the item visible.

Safe verification: mocked save, unsave, 401, and network-failure tests.

### P2 — Contribution and account completeness

#### 7. Make contribution validation contract-complete

Scope: field-level validation for shared schema constraints, safe ISO date parsing, category support if product requires it, and duplicate-submit guard.

Files: `ContributeScreen.tsx`, optionally shared client validation utilities under `apps/mobile/src/validation/`.

Acceptance criteria: invalid values never reach the server; duplicate taps create one request; duplicate warnings are informational and clearly labeled.

Safe verification: validation unit tests and mocked submit success/failure tests.

#### 8. Move My Contributions into Profile

Scope: add Profile → My Contributions entry and retain post-submit shortcut.

Files: `ProfileScreen.tsx`, `App.tsx`, `ContributionsScreen.tsx`.

Acceptance criteria: users can reach submissions without creating a new contribution; approved, pending, changes-requested, and rejected states render safely.

Safe verification: navigation tests and mocked submission-list responses.

#### 9. Complete requested-change resubmission

Scope: show review feedback, edit the supported fields, validate, submit PATCH, and refresh status.

Files: `ContributionsScreen.tsx`, `api.ts`.

Acceptance criteria: successful changes-requested resubmission returns to Pending Review; failed update preserves edits.

Safe verification: mocked PATCH success/validation/network tests.

#### 10. Implement profile editing

Scope: add an edit form for fields already supported by `updateProfileSchema`; do not invent avatar upload or account deletion.

Files: `ProfileScreen.tsx`, `api.ts`.

Acceptance criteria: GET data prefills form; PATCH response replaces local profile; validation matches shared schema; save is guarded.

Safe verification: mocked GET/PATCH tests and mobile TypeScript check.

### P3 — UX quality and accessibility

#### 11. Add consistent skeletons, accessibility, and touch targets

Scope: shared loading/error/empty primitives, labels, roles, 44 pt hit areas, encoding cleanup, and consistent button/card styles.

Files: `apps/mobile/src/components/`, `apps/mobile/src/screens/`, `App.tsx`, `theme/colors.ts`.

Acceptance criteria: all interactive controls are accessible; no mojibake icons/text; loading and error states use the same visual language.

Safe verification: TypeScript check, snapshot/manual accessibility review, Android visual smoke test.

#### 12. Add OS share sheet as a separate future feature

Scope: native share action for title and official URL only.

Dependency: product approval and React Native share implementation; no current backend endpoint is required.

Acceptance criteria: clearly marked future until implemented; share never reports success without the OS action being invoked.

Safe verification: platform smoke test; no database changes.

### P4 — Provider identity and optional import

#### 13. Define the provider identity and linked-account data model

Priority/dependencies: P4; depends on Tasks 1–3 and backend security review. This must precede Google/ORCID implementation.

Scope: design how one NxtOpp user can own email/password, Google, and ORCID methods; define provider issuer/subject uniqueness, explicit linking/unlinking, re-authentication, last-method protection, revocation, recovery, and audit events.

Expected files later: `services/api/prisma/schema.prisma`, shared provider schemas/types, auth services/routes/controllers, migration design, and Profile account-settings screens.

Explicit exclusions: automatic email matching, silent account merging, provider SDK selection, and database migration execution during this documentation task.

Acceptance criteria:

- One provider identity cannot belong to multiple users.
- Linking requires an authenticated existing account and explicit confirmation.
- Unlinking the last usable method is rejected.
- Conflict, revoked, and recovery states are defined.
- Provider tokens and secrets never enter mobile state or logs.

Safe verification: schema/service design review and isolated unit-test planning; no migration or production database mutation.

External prerequisites: provider identity documentation, OAuth security review, secret-management policy, and a recovery decision.

#### 14. Implement Google Sign-In as an optional provider

Priority/dependencies: P4; depends on Task 13, Google registration, native client configuration, and backend OAuth design.

Expected files later: auth provider service/routes, shared schemas/types, `AuthContext`, provider UI, deep-link/native configuration, and environment documentation.

Acceptance criteria:

- Login and explicit link flows use authorization code plus state and PKCE where supported.
- Backend validates issuer, audience, subject, code, redirect URI, and expiration.
- Cancellation, provider error, duplicate identity, conflict, retry, and revoked states are user-visible.
- Only NxtOpp tokens use the existing secure-storage path.

Safe verification: mocked callback/security tests, provider contract tests, Android device smoke test, and later iOS smoke test.

External prerequisites: Google Cloud OAuth clients, Android signing fingerprints, future iOS client, redirect/deep-link registration, production secrets, and official documentation review.

#### 15. Implement ORCID OAuth authentication/linking as a separate provider

Priority/dependencies: P4; depends on Task 13 and ORCID registration/scope decisions.

Expected files later: ORCID auth service/routes, shared schemas/types, provider UI, secure callback/deep-link handling, and Profile Linked Accounts UI.

Acceptance criteria:

- ORCID identity login/linking is distinct from publication import authorization.
- State, PKCE where applicable, issuer, subject, redirect URI, code expiration, and configured client are validated.
- Exact minimum scopes are documented and enforced.
- Revocation, cancellation, duplicate identity, conflict, and retry are handled.

Safe verification: mocked OAuth security tests, route contract tests, Android deep-link smoke test, and later iOS smoke test.

External prerequisites: ORCID application registration, API mode, exact scopes, redirect URIs, client secrets, rate limits, API version, and official documentation review.

#### 16. Add secure Linked Accounts UI

Priority/dependencies: P4; depends on Task 13 and at least one provider route.

Expected files later: Profile/account-settings screen, auth context/actions, API client methods, and shared account types.

Acceptance criteria:

- Provider status is server-backed.
- Link/unlink actions require explicit confirmation and pending states.
- Conflicts do not overwrite or merge accounts silently.
- The last usable method cannot be removed.
- Logout and session expiry remain correct.

Safe verification: mocked link/unlink success, conflict, cancellation, revoked, and network tests; accessibility review.

#### 17. Design and implement optional ORCID publication import

Priority/dependencies: P4; depends on Task 13, ORCID provider decisions, publication API capability verification, and an approved publication data model.

Expected files later: Prisma publication/import models, shared schemas/types, import routes/services, mobile import screens, progress/retry handling, and provenance UI.

Acceptance criteria:

- Import is explicitly user initiated and separately consented.
- Preview precedes create/update confirmation.
- DOI/stable-identifier duplicate handling is conservative when identifiers are absent.
- Progress, partial success, per-record failure, retry, empty, and disconnect states exist.
- Imported data retains approved attribution/provenance.

Safe verification: mocked ORCID responses, duplicate tests, partial-failure tests, API contract tests, and accessibility review. No live import or destructive database test without approved fixtures.

External prerequisites: official ORCID API/scope verification, data-retention/privacy review, publication mapping, duplicate policy, rate-limit strategy, and approved schema/API design.

## 10. Definition of done for the student app flow

The student flow is complete when:

- Launch deterministically resolves to authenticated shell or usable auth screens.
- The five tabs are stable, accessible, and protected.
- Home and Explore load approved opportunities with error, empty, refresh, filter, and pagination behavior.
- Detail correctly displays trust data, opens the official source, and confirms save/report actions.
- Saved reflects server truth.
- Contribution validates against the shared contract, handles duplicate warnings, and links to My Contributions.
- My Contributions is reachable from Profile and supports status tracking and requested changes.
- Profile reads and edits only fields supported by the existing API and provides logout.
- Optional Google/ORCID capabilities are either securely implemented from approved contracts or explicitly hidden as future work.
- Linked Accounts never silently merges identities or removes the last usable sign-in method.
- ORCID import remains separate from ORCID sign-in and is not shown without verified API/data contracts.
- Session expiry, network failure, empty data, and Android back behavior are explicit and testable.
- No unsupported feature—especially share, password reset, account deletion, or Google/ORCID auth—is presented as implemented.

## 12. Authentication system audit and implementation plan

This section is the definitive authentication baseline. “Verified current” describes repository behavior inspected for this specification. “Planned” describes future work and must not be presented as implemented until its API, data model, native setup, and security tests exist.

### 12.1 Verified current authentication surface

| Area | Verified current behavior | Evidence |
|---|---|---|
| Registration | `POST /api/v1/auth/register` accepts `name`, `email`, and `password`; email is normalized, password requires 8+ characters, uppercase, and number, and the server creates a `User`, empty `Profile`, and active session. | `packages/shared/src/schemas.ts`, `services/api/src/modules/auth/auth.routes.ts`, `services/api/src/modules/auth/auth.service.ts` |
| Login | `POST /api/v1/auth/login` creates a server session and returns the user plus tokens. Invalid credentials are generic; suspended users receive `ACCOUNT_SUSPENDED`. | `services/api/src/modules/auth/auth.service.ts` |
| Refresh/logout | `POST /api/v1/auth/refresh` rotates a mobile refresh token; hashes are stored in `AuthSession`. Reuse/revocation/expiry invalidates the session family. Logout revokes one session; logout-all revokes all. | `services/api/src/modules/auth/auth.controller.ts`, `services/api/src/modules/auth/session.service.ts`, `services/api/prisma/schema.prisma` |
| Protected requests | Bearer access tokens are checked for signature, user status, and active session. The mobile client uses one shared refresh request and retries an original request once. | `services/api/src/middleware/auth.ts`, `apps/mobile/src/services/api.ts` |
| Mobile persistence | Access tokens are memory-only. Refresh tokens use `react-native-keychain`; no AsyncStorage/plain-preference fallback exists. Startup restores before protected tabs render. | `apps/mobile/src/services/secureStorage.ts`, `apps/mobile/src/auth/AuthContext.tsx`, `apps/mobile/App.tsx` |
| Auth boundary | `AuthContext` exposes loading/authenticated/unauthenticated states; restoration has visible UI; logout clears local auth immediately and then attempts revocation. | `apps/mobile/src/auth/AuthContext.tsx`, `apps/mobile/App.tsx` |
| Native/test boundary | Android CLI project and Keychain dependency exist. No `apps/mobile/ios` project exists, so iOS setup is unverified. Focused auth/session tests exist but do not prove delivery, providers, or device behavior. | `apps/mobile/package.json`, `apps/mobile/android/`, `apps/mobile/src/auth/auth-state.test.ts`, `services/api/tests/client.refresh.test.ts`, `services/api/tests/auth.security.test.ts`, `services/api/tests/session.service.test.ts` |

The current registration flow does not verify email ownership and returns a usable session before verification. That is a backend policy change, not a mobile-only feature.

### 12.2 Verified missing infrastructure

Inspection of the mobile app, API, shared contracts, Prisma schema/migrations, package manifests, environment keys, and native project found no email/OTP route, challenge model, mail adapter/provider, SMTP/API credential, password recovery route, background queue/worker, Google SDK/OAuth route, ORCID OAuth route, provider identity model, deep-link configuration, or publication-import contract. Existing `Verification` models concern opportunity review by ambassadors/admins and must not be reused for authentication. Evidence includes `services/api/package.json`, `services/api/src/config/env.ts`, `services/api/.env.example`, `packages/shared/src/schemas.ts`, `packages/shared/src/types.ts`, `services/api/prisma/schema.prisma`, `services/api/prisma/migrations/`, and `apps/mobile/android/`. Secret values were not reproduced.

### 12.3 Email verification and password recovery plan

Add an approved `AuthChallenge` model (or separate models) with random ID, user/email, purpose (`EMAIL_VERIFICATION` or `PASSWORD_RESET`), keyed code/token hash, expiry, attempts/max attempts, consumed/superseded timestamps, creation time, and rate-limit metadata. Never store/log raw codes, reset tokens, passwords, or mail credentials.

Recommended controls: CSPRNG six-digit codes; approximately ten-minute TTL; maximum five attempts; resend cooldown of about sixty seconds; supersede older active challenges; atomic one-time consumption; per-account, per-IP, and global delivery limits; generic responses that resist account enumeration; `emailVerifiedAt` on `User`; and bounded cleanup that is not required for correctness. Product must decide whether unverified users can log in, discover, save, contribute, or create sessions. Recommendation: require verification before contribution/sensitive actions, or explicitly require it before all login.

Add a provider-neutral server mail adapter with a development sink, production secret contract, timeouts/retries, redacted logs, and delivery/bounce handling. No mail dependency or provider is currently selected. Future operations must preserve `{ success, data, error }`; likely operations are verify and resend, but exact routes and whether registration returns pending verification or a session require approval.

Forgot-password must have a generic `POST /auth/password/forgot` result for every syntactically valid email, a `PASSWORD_RESET` challenge, one-time code or approved deep-link reset, the existing password rules, atomic consumption, and revocation of all prior sessions after change. Mobile needs Forgot Password and Reset Password screens with validation, guarded submits, retry, expiry/replay restart, and no token/password in route parameters. Deep links require native app/universal-link ownership and domain association before implementation.

### 12.4 Google, ORCID, and linking plan

Google is not implemented. Before coding, register Android and future iOS clients using real package/bundle IDs and signing fingerprints; select an official supported authorization/redirect flow; configure server-side audiences, issuers, redirects, and secrets; and validate issuer, audience, subject, code/redirect binding, expiry, nonce/state/PKCE as applicable. Never trust client email/profile fields. Only NxtOpp tokens may reach the existing session response/storage. Handle cancellation, outage, invalid credentials, duplicate identity, conflict, and network failure distinctly.

ORCID is also absent and must remain separate from publication import. Use server-owned state and authorization-code exchange, PKCE where supported, exact redirects, minimum approved scopes, and server validation of issuer, subject, code, expiry, and state. Add a provider identity relation with provider/issuer/subject/owner and uniqueness preventing one identity belonging to multiple users. Do not auto-link by email. Linking requires an authenticated account, explicit confirmation, atomic conflict checks, audit events, and last-method protection; unlinking requires recent authentication/step-up. Provider tokens stay server-side. Publication import needs separate consent, scopes, provenance, retention, mapping, and duplicate policy.

### 12.5 Mobile authentication UX

| Screen/state | Required behavior |
|---|---|
| Restoration | Visible branded loading state, no tabs, secure read/refresh, and deterministic Login/Retry after invalid/revoked/network failure; never a permanent blank. |
| Login | Email/password validation, disabled pending submit, generic credential error, suspended guidance, network retry, Forgot Password/Register links, accessible password visibility control; Android Back exits/backgrounds from auth root. |
| Register | Name/email/password/confirmation, rules matching server, duplicate-submit guard, safe duplicate-email feedback, and future Verify Email routing if policy requires it. |
| Verify/Forgot/Reset (future) | Code entry with resend cooldown and expiry/attempt errors; generic forgot confirmation; one-time reset; session revocation; success returns to Login. Never put secrets in navigation or logs. |
| Provider/linking (future) | Server-backed status, explicit link/unlink confirmation, pending/cancel/conflict/revoked/error states, last-method protection, and Back cancellation without clearing a valid NxtOpp session. |

All auth mutations require an in-flight guard, accessible visible feedback, and server-confirmed success. Preserve AuthContext, secure storage, single-flight refresh, and one-retry behavior.

### 12.6 Dependency-aware authentication backlog

#### Auth-0 — Freeze current contract and tests

Files: `apps/mobile/src/auth/AuthContext.tsx`, `apps/mobile/src/services/api.ts`, `apps/mobile/src/services/secureStorage.ts`, `services/api/src/modules/auth/`, `services/api/src/middleware/auth.ts`, `packages/shared/src/schemas.ts`, `packages/shared/src/types.ts`.

Acceptance: test startup success/no token/invalid refresh/network failure/logout despite network failure/concurrent refresh/revoked session/no second retry; no secrets logged. Verify with mobile/API unit tests and TypeScript checks; no database mutation.

#### Auth-1 — Approve verification/recovery policy and model

Scope: unverified access, challenge fields, TTL/attempts/resend limits, generic responses, audit events, reset session policy, cleanup, and rollback. Later files: Prisma schema/migration, shared contracts, auth routes/services, env documentation. Acceptance: threat model covers expiry, replay, enumeration, concurrency, suspension; opportunity `Verification` is not reused. Dependency: product/security approval.

#### Auth-2 — Add challenge persistence safely

Scope: approved model/indexes, atomic consume/supersede, bounded cleanup, and audit events. Acceptance: raw secrets never stored; concurrent use succeeds at most once; expired/replayed challenges fail; rollback is documented. Verify isolated tests with disposable fixtures; no shared/production DB mutation.

#### Auth-3 — Add mail adapter and delivery controls

Scope: provider-neutral adapter, templates, development sink, production secret contract, retry/timeout, redaction, metrics. Acceptance: development cannot accidentally send real mail and failures do not disclose accounts. Dependencies: provider, verified sender/domain, secret management, bounce/complaint and privacy review.

#### Auth-4 — Implement registration verification/resend

Files: auth routes/controller/service, shared contracts, `apps/mobile/src/auth/AuthContext.tsx`, `LoginScreen.tsx`, `RegisterScreen.tsx`, and verification screen. Acceptance: policy is server-enforced, resend limited, submit guarded, navigation deterministic. Verify API contract, mail-sink, and mobile state tests.

#### Auth-5 — Implement forgot/reset password

Files: auth service/routes, shared contracts, mobile Forgot/Reset screens, approved deep-link setup if selected. Acceptance: generic response, one-time reset, session revocation, no stale replay, complete pending/network/error states. Verify enumeration, expiry, replay, race, suspension, and mobile tests.

#### Auth-6 — Harden operational controls

Scope: rate limits, audit/reuse monitoring, support recovery, suspended/unverified policy. Acceptance: limits and safe copy tested; no secrets in telemetry. Verify isolated security tests only.

#### Auth-7 — Define provider identity/linking model

Later files: Prisma migration/schema, shared contracts, provider services/routes, Profile account settings. Acceptance: no silent merge; one identity/one user; last usable method protected; credentials server-side. Dependencies: provider scope, privacy/security review, recovery decision.

#### Auth-8 — Implement Google after Auth-7

Scope: native authorization, backend validation/exchange, NxtOpp session, cancellation/conflict UX, Android then iOS setup. Acceptance: issuer/audience/subject/expiry/state/PKCE/redirect checks pass; Android device smoke test; iOS hidden until project exists. Dependencies: Google clients, fingerprints, redirects, secrets, official docs.

#### Auth-9 — Implement ORCID after Auth-7

Scope: ORCID auth/link, exact scopes, conflict/revocation, linked UI; import remains separate. Acceptance: server validates state/code/issuer/subject/redirect and auth cannot enable import. Verify mocked OAuth and platform deep-link tests; no live import or destructive DB test.

### 12.7 Authentication security release checklist

- Passwords, OTPs, reset tokens, provider codes, state, nonce, PKCE verifiers, and credentials never enter logs/analytics or unnecessary responses.
- Refresh rotation remains atomic/single-flight; provider/verification flows cannot create infinite 401 retries.
- Challenge consumption and identity linking are atomic and race-tested.
- Enumeration resistance, rate limits, replay prevention, session revocation, and audit events are explicit.
- Provider issuer/audience/subject/redirect/state/nonce/PKCE/expiry/environment are validated server-side.
- Native redirect ownership is verified on each supported platform before enabling a provider button.
- Keychain/Keystore storage remains mandatory with no insecure fallback.
- Unimplemented capabilities are hidden or explicitly future; no nonfunctional provider button is shown.

## 13. Unresolved questions

1. Should Home and Explore expose save controls directly, or should Save remain a Detail-only action for the first release?
2. Should an offline session restoration failure offer a Retry button before Login, or is immediate Login the desired policy?
3. Which exact review comments should students see on `SubmissionReviewDto`, and should rejected submissions be editable or only archived?
4. Does the product want mode, location, sort, or deadline filters in the first Explore release, given that some are backend-supported but not currently exposed?
5. When will the iOS native React Native project be added so Keychain setup can be built and verified?
6. Which Google and ORCID OAuth clients, redirect URIs, environments, and approved scopes will be used?
7. What is the supported recovery path if a student revokes a provider or loses access to email/password?
8. Which provider issuer/subject identity fields and uniqueness constraints will be approved for Prisma?
9. What publication record model, retention policy, and destination records are intended for ORCID import?

