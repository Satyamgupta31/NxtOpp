-- Apply with `prisma migrate deploy`; do not mutate an existing database automatically.
ALTER TABLE "User" ADD COLUMN "emailVerifiedAt" DATETIME;
-- Existing accounts predate email verification and remain usable; new registrations set this explicitly after OTP verification.
UPDATE "User" SET "emailVerifiedAt" = CURRENT_TIMESTAMP WHERE "emailVerifiedAt" IS NULL;
