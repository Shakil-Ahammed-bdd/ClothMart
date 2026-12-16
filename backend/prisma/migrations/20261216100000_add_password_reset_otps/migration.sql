-- Additive migration: PasswordResetOtp table for 6-digit OTP and single-use reset tokens

CREATE TABLE IF NOT EXISTS "password_reset_otps" (
  "id" SERIAL NOT NULL,
  "userId" INTEGER NOT NULL,
  "email" TEXT NOT NULL,
  "otpHash" TEXT NOT NULL,
  "purpose" TEXT NOT NULL DEFAULT 'PASSWORD_RESET',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 5,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "resendAvailableAt" TIMESTAMP(3) NOT NULL,
  "verifiedAt" TIMESTAMP(3),
  "resetTokenHash" TEXT,
  "resetTokenExpiresAt" TIMESTAMP(3),
  "usedAt" TIMESTAMP(3),
  "invalidatedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "password_reset_otps_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "password_reset_otps_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "password_reset_otps_resetTokenHash_key" ON "password_reset_otps"("resetTokenHash");
CREATE INDEX IF NOT EXISTS "password_reset_otps_userId_purpose_idx" ON "password_reset_otps"("userId", "purpose");
CREATE INDEX IF NOT EXISTS "password_reset_otps_email_createdAt_idx" ON "password_reset_otps"("email", "createdAt");
CREATE INDEX IF NOT EXISTS "password_reset_otps_expiresAt_idx" ON "password_reset_otps"("expiresAt");
