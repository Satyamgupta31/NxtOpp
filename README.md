# NxtOpp — Community-Powered Academic & Career Discovery Platform (MVP)

> **"Anyone can contribute. Trusted people verify. Everyone discovers."**

NxtOpp solves fragmented opportunity discovery for students. Instead of searching through WhatsApp, Telegram, and miscellaneous portals, students discover verified academic and career opportunities (hackathons, research fellowships, scholarships, competitions, internships, workshops) from a single trusted platform maintained by authorized campus ambassadors.

---

## 🏗️ Architectural Overview

This repository is organized as a production-quality modular monolith using **npm workspaces**:

```text
├── packages/
│   └── shared/          # Shared TypeScript domain models, Zod validation schemas,
│                        # DTO interfaces, duplicate detection engine, and enums
├── services/
│   └── api/             # Modular Express.js backend with Prisma ORM, JWT auth,
│                        # RBAC middleware, full-text search, audit logging & tests
└── apps/
    ├── web/             # Next.js 14 responsive web platform for Students,
    │                    # Ambassador Review Queue, and Platform Admin Console
    └── mobile/          # React Native mobile application with bottom-tab navigation
                         # (Home, Explore, Contribute, Saved, Profile)
```

---

## 🔄 Core Verification Pipeline

```text
               ANY STUDENT / USER
                       │
                       ▼
                 Submit Post
                       │
                       ▼
        Automated Duplicate & Format Checks
                       │
                       ▼
            AMBASSADOR REVIEW QUEUE
                       │
       ┌───────────────┼───────────────┐
       ▼               ▼               ▼
    APPROVE          REJECT     REQUEST CHANGES
       │                               │
       │                               ▼
       │                          Student Edits
       │                               │
       └───────────────┬───────────────┘
                       ▼
                   PUBLISHED
                       │
                       ▼
        PUBLIC DISCOVERY & VERIFIED BADGE
```

---

## 👥 Seeded Personas & Credentials

For immediate testing, run `npm run db:seed` to populate the following accounts:

| Role | Name | Email | Password | Scope / Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | System Admin | `admin@nxtopp.org` | `Password123!` | Full governance, user suspension, ambassador approvals, status overrides, audit log exploration |
| **Ambassador** | Satyam Kumar (IIT Delhi Lead) | `ambassador.iitd@nxtopp.org` | `Password123!` | Review queue, verification checklist, approve/reject/request changes, update requests, reports |
| **Ambassador** | Priya Sharma (IIT Bombay Lead) | `ambassador.iitb@nxtopp.org` | `Password123!` | Review queue, source validation, update suggestions |
| **Student** | Aarav Patel | `student.aarav@nxtopp.org` | `Password123!` | Browse verified opportunities, search & filter, bookmark, submit discoveries, suggest updates |
| **Student** | Ananya Roy | `student.ananya@nxtopp.org` | `Password123!` | Browse, save, report, submit |
| **Admin** | Platform Administrator | `admin@nxtopp.org` | `Password123!` | Full governance, user suspension, ambassador approvals, status overrides, audit log exploration |
| **Ambassador** | Satyam Sharma (IIT Delhi Lead) | `satyam.ambassador@nxtopp.org` | `Password123!` | Review queue, verification checklist, approve/reject/request changes, update requests, reports |
| **Ambassador** | Priya Patel (IIT Bombay Lead) | `priya.ambassador@nxtopp.org` | `Password123!` | Review queue, source validation, update suggestions |
| **Student** | Aarav Verma | `aarav.student@nxtopp.org` | `Password123!` | Browse verified opportunities, search & filter, bookmark, submit discoveries, suggest updates |
| **Student** | Ananya Gupta | `ananya.student@nxtopp.org` | `Password123!` | Browse, save, report, submit |

*Note: The web navigation bar includes an active persona dropdown to instantly switch between accounts during demo and evaluation.*

---

## 🚀 Quick Start & Development

### 1. Prerequisites
- Node.js `v18+` or `v20+`
- npm `v9+` or `v10+`

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure API Secrets
Copy `.env.example` to `.env`, then set `DATABASE_URL`, `JWT_ACCESS_SECRET`, and
`JWT_REFRESH_SECRET`. Both JWT secrets are required and must be at least 32
characters. Generate each value outside version control, for example:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

### 4. Setup Database (Prisma + SQLite / PostgreSQL)
```bash
# Generate Prisma Client and create/apply a development migration
npm run db:generate
npm run db:migrate

# Seed development database with rich verified opportunities
npm run db:seed
```

Deploy the checked-in migrations in production with `npm run db:deploy`. Do not
use `prisma db push` as a production migration mechanism.

### 5. Run Automated Test Suite
```bash
npm run test --workspace=@nxtopp/api
```

### 6. Start Development Servers
```bash
# Start Backend API (http://localhost:4000)
npm run dev:api

# Optional for local development: the web app defaults to http://localhost:4000.
# Required in production: configure NXTOPP_API_ORIGIN in the web deployment
# environment (for example, https://api.example.com).

# Start Web Portal (http://localhost:3000)
npm run dev:web
```

---

## 📡 REST API Documentation (`/api/v1`)

### Authentication
- `POST /api/v1/auth/register` — Register a student account
- `POST /api/v1/auth/login` — Sign in and receive JWT access & refresh tokens
- `POST /api/v1/auth/refresh` — Refresh expired access token
- `POST /api/v1/auth/logout` — Revoke active session

### Student Discovery & Profile
- `GET /api/v1/posts` — Search and filter verified opportunities (with pagination)
- `GET /api/v1/posts/:id` — Get discovery details with verification provenance
- `POST /api/v1/posts/check-duplicate` — Preflight duplicate detection endpoint
- `POST /api/v1/posts` — Submit a new discovery post (`PENDING_REVIEW`)
- `PATCH /api/v1/posts/:id` — Edit and resubmit revision (`CHANGES_REQUESTED` → `PENDING_REVIEW`)
- `POST /api/v1/posts/:id/save` — Bookmark opportunity
- `DELETE /api/v1/posts/:id/save` — Remove bookmark
- `POST /api/v1/posts/:id/update-suggestion` — Suggest update on published post
- `POST /api/v1/posts/:id/report` — Report incorrect or suspicious discovery
- `GET /api/v1/me` — Current user profile and counts
- `PATCH /api/v1/me` — Update student profile metadata (skills, interests, degree)
- `GET /api/v1/me/saved` — User's saved opportunities
- `GET /api/v1/me/submissions` — User's submitted discoveries and review status

### Ambassador Moderation
- `GET /api/v1/ambassador/review-queue` — Review queue with duplicate match scoring
- `GET /api/v1/ambassador/submissions/:id` — Deep source inspection and submission data
- `POST /api/v1/ambassador/reviews/:id/approve` — Verify & publish discovery
- `POST /api/v1/ambassador/reviews/:id/reject` — Reject with reviewer comments
- `POST /api/v1/ambassador/reviews/:id/request-changes` — Request changes with feedback
- `GET /api/v1/ambassador/update-requests` — List community update suggestions
- `POST /api/v1/ambassador/update-requests/:id/review` — Approve/apply or dismiss updates
- `GET /api/v1/ambassador/reports` — Community reports queue
- `GET /api/v1/ambassador/my-reviews` — Ambassador track record and audit history

### Platform Governance & Admin
- `GET /api/v1/admin/dashboard-stats` — Platform health and moderation metrics
- `GET /api/v1/admin/users` — List and search platform users
- `PATCH /api/v1/admin/users/:id/status` — Suspend or activate user accounts
- `PATCH /api/v1/admin/users/:id/role` — Promote user to Ambassador or Admin
- `GET /api/v1/admin/ambassadors` — Ambassador applications and active roster
- `POST /api/v1/admin/ambassadors/:id/approve` — Approve campus ambassador application
- `POST /api/v1/admin/ambassadors/:id/revoke` — Revoke ambassador privileges
- `GET /api/v1/admin/posts` — Moderation view of all platform posts
- `PATCH /api/v1/admin/posts/:id/status` — Administrative status override
- `GET /api/v1/admin/audit-logs` — Immutable, append-only platform audit logs
- `POST /api/v1/admin/reports/:id/resolve` — Resolve or dismiss flagged reports

---

## 🔒 Security & Quality Standards
- **Server-Side Authorization**: Roles are never trusted from client payloads. RBAC middleware strictly guards review and admin endpoints.
- **Append-Only Audit Logs**: Every administrative action, post approval, rejection, and role upgrade is permanently recorded in the `AuditLog` table with metadata.
- **Safe Input Validation**: All input bodies, path parameters, and search queries are strictly validated via Zod schemas.
- **Multi-Factor Duplicate Engine**: Combines canonical URL normalization, token Jaccard similarity, Levenshtein distance, and organizer checks to warn contributors in real time before submitting.
