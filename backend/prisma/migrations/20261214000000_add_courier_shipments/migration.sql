-- Additive migration: Courier integration (Steadfast & Pathao), shipments, status history, and webhook events

DO $$ BEGIN
  CREATE TYPE "CourierProvider" AS ENUM ('STEADFAST', 'PATHAO');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "CourierEnvironment" AS ENUM ('SANDBOX', 'PRODUCTION');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "NormalizedShipmentStatus" AS ENUM (
    'PENDING',
    'BOOKED',
    'PICKED_UP',
    'IN_TRANSIT',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    'DELIVERY_FAILED',
    'RETURNED',
    'CANCELLED'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "courier_configs" (
  "id" SERIAL NOT NULL,
  "provider" "CourierProvider" NOT NULL,
  "isEnabled" BOOLEAN NOT NULL DEFAULT false,
  "environment" "CourierEnvironment" NOT NULL DEFAULT 'SANDBOX',
  "credentials" JSONB NOT NULL DEFAULT '{}',
  "defaultPickupStoreId" TEXT,
  "lastTestedAt" TIMESTAMP(3),
  "lastTestStatus" TEXT,
  "lastTestMessage" TEXT,
  "updatedById" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "courier_configs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "courier_configs_provider_key" ON "courier_configs"("provider");

CREATE TABLE IF NOT EXISTS "shipments" (
  "id" SERIAL NOT NULL,
  "orderId" INTEGER NOT NULL,
  "provider" "CourierProvider" NOT NULL,
  "environment" "CourierEnvironment" NOT NULL DEFAULT 'SANDBOX',
  "consignmentId" TEXT,
  "trackingCode" TEXT,
  "trackingUrl" TEXT,
  "merchantOrderId" TEXT NOT NULL,
  "status" "NormalizedShipmentStatus" NOT NULL DEFAULT 'PENDING',
  "providerStatus" TEXT,
  "codAmount" DECIMAL(12,2) NOT NULL,
  "deliveryFee" DECIMAL(12,2),
  "parcelWeight" DECIMAL(8,2),
  "itemDescription" TEXT,
  "quantity" INTEGER NOT NULL DEFAULT 1,
  "recipientName" TEXT NOT NULL,
  "recipientPhone" TEXT NOT NULL,
  "recipientAddress" TEXT NOT NULL,
  "deliveryInstructions" TEXT,
  "pickupStoreId" TEXT,
  "rawRequest" JSONB,
  "rawResponse" JSONB,
  "errorMessage" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "bookedById" INTEGER,
  "bookedAt" TIMESTAMP(3),
  "lastSyncedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "shipments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "shipments_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "shipments_bookedById_fkey" FOREIGN KEY ("bookedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "shipments_merchantOrderId_key" ON "shipments"("merchantOrderId");
CREATE UNIQUE INDEX IF NOT EXISTS "shipments_provider_consignmentId_key" ON "shipments"("provider", "consignmentId");
CREATE INDEX IF NOT EXISTS "shipments_orderId_isActive_idx" ON "shipments"("orderId", "isActive");
CREATE INDEX IF NOT EXISTS "shipments_trackingCode_idx" ON "shipments"("trackingCode");
CREATE INDEX IF NOT EXISTS "shipments_status_idx" ON "shipments"("status");

CREATE TABLE IF NOT EXISTS "shipment_status_history" (
  "id" SERIAL NOT NULL,
  "shipmentId" INTEGER NOT NULL,
  "status" "NormalizedShipmentStatus" NOT NULL,
  "providerStatus" TEXT,
  "message" TEXT,
  "source" TEXT NOT NULL DEFAULT 'SYSTEM',
  "rawPayload" JSONB,
  "changedById" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "shipment_status_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "shipment_status_history_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "shipment_status_history_shipmentId_idx" ON "shipment_status_history"("shipmentId");
CREATE INDEX IF NOT EXISTS "shipment_status_history_createdAt_idx" ON "shipment_status_history"("createdAt");

CREATE TABLE IF NOT EXISTS "courier_webhook_events" (
  "id" SERIAL NOT NULL,
  "provider" "CourierProvider" NOT NULL,
  "eventKey" TEXT NOT NULL,
  "consignmentId" TEXT,
  "merchantOrderId" TEXT,
  "shipmentId" INTEGER,
  "eventType" TEXT,
  "providerStatus" TEXT,
  "normalizedStatus" "NormalizedShipmentStatus",
  "signatureValid" BOOLEAN NOT NULL DEFAULT false,
  "processed" BOOLEAN NOT NULL DEFAULT false,
  "processingError" TEXT,
  "headers" JSONB,
  "payload" JSONB NOT NULL,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processedAt" TIMESTAMP(3),
  CONSTRAINT "courier_webhook_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "courier_webhook_events_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "shipments"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "courier_webhook_events_eventKey_key" ON "courier_webhook_events"("eventKey");
CREATE INDEX IF NOT EXISTS "courier_webhook_events_provider_consignmentId_idx" ON "courier_webhook_events"("provider", "consignmentId");
CREATE INDEX IF NOT EXISTS "courier_webhook_events_processed_idx" ON "courier_webhook_events"("processed");
