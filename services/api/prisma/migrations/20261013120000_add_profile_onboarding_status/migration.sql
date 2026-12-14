-- Migration: 20261013120000_add_profile_onboarding_status
-- Purpose: Provide an explicit server-side completion flag for first-time onboarding
-- Apply with `prisma migrate deploy`; do not run destructive database commands or apply without authorization.

ALTER TABLE "Profile" ADD COLUMN "isOnboarded" BOOLEAN NOT NULL DEFAULT 0;
ALTER TABLE "Profile" ADD COLUMN "onboardedAt" DATETIME;

-- Backfill: mark profiles with established academic identity or skills as onboarded
UPDATE "Profile"
SET "isOnboarded" = 1, "onboardedAt" = CURRENT_TIMESTAMP
WHERE ("degree" IS NOT NULL AND TRIM("degree") != '')
   OR ("department" IS NOT NULL AND TRIM("department") != '')
   OR ("skills" IS NOT NULL AND "skills" != '[]' AND "skills" != '');

