-- Track known user devices for risk-based suspicious/new-device login email alerts

CREATE TABLE IF NOT EXISTS "user_login_devices" (
  "id" SERIAL NOT NULL,
  "userId" INTEGER NOT NULL,
  "deviceFingerprint" TEXT NOT NULL,
  "deviceLabel" TEXT,
  "browser" TEXT,
  "os" TEXT,
  "lastIp" TEXT,
  "lastLocation" TEXT,
  "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "user_login_devices_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "user_login_devices_userId_deviceFingerprint_key" ON "user_login_devices"("userId", "deviceFingerprint");
CREATE INDEX IF NOT EXISTS "user_login_devices_userId_idx" ON "user_login_devices"("userId");

DO $$ BEGIN
  ALTER TABLE "user_login_devices" ADD CONSTRAINT "user_login_devices_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
