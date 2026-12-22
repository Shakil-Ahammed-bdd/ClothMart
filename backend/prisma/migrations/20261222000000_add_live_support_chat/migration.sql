-- Live Chat & Multi-Admin Customer Support System

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "SupportConversationStatus" AS ENUM ('OPEN', 'PENDING', 'RESOLVED', 'CLOSED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "SupportParticipantRole" AS ENUM ('CUSTOMER', 'MODERATOR', 'MAIN_ADMIN');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "SupportMessageType" AS ENUM ('TEXT', 'ATTACHMENT', 'SYSTEM');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- AlterTable: users (dynamic support chat permission for moderators/admins)
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "canAccessSupportChat" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable: support_conversations
CREATE TABLE IF NOT EXISTS "support_conversations" (
  "id" SERIAL NOT NULL,
  "customerId" INTEGER NOT NULL,
  "assignedModeratorId" INTEGER,
  "status" "SupportConversationStatus" NOT NULL DEFAULT 'OPEN',
  "portal" "OrderType" NOT NULL DEFAULT 'RETAIL',
  "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastMessagePreview" TEXT,
  "lastMessageSenderId" INTEGER,
  "customerUnreadCount" INTEGER NOT NULL DEFAULT 0,
  "staffUnreadCount" INTEGER NOT NULL DEFAULT 0,
  "resolvedAt" TIMESTAMP(3),
  "resolvedById" INTEGER,
  "closedAt" TIMESTAMP(3),
  "closedById" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "support_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable: support_messages
CREATE TABLE IF NOT EXISTS "support_messages" (
  "id" SERIAL NOT NULL,
  "conversationId" INTEGER NOT NULL,
  "senderId" INTEGER,
  "senderRole" "SupportParticipantRole" NOT NULL,
  "senderName" TEXT NOT NULL,
  "senderAvatar" TEXT,
  "messageType" "SupportMessageType" NOT NULL DEFAULT 'TEXT',
  "message" TEXT NOT NULL DEFAULT '',
  "attachmentUrl" TEXT,
  "attachmentName" TEXT,
  "attachmentType" TEXT,
  "attachmentSize" INTEGER,
  "clientMessageId" TEXT,
  "isInternalNote" BOOLEAN NOT NULL DEFAULT false,
  "isReadByCustomer" BOOLEAN NOT NULL DEFAULT false,
  "isReadByStaff" BOOLEAN NOT NULL DEFAULT false,
  "readByCustomerAt" TIMESTAMP(3),
  "readByStaffAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "support_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable: support_conversation_participants
CREATE TABLE IF NOT EXISTS "support_conversation_participants" (
  "id" SERIAL NOT NULL,
  "conversationId" INTEGER NOT NULL,
  "userId" INTEGER NOT NULL,
  "participantRole" "SupportParticipantRole" NOT NULL,
  "lastReadAt" TIMESTAMP(3),
  "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "support_conversation_participants_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "support_conversations_customerId_key" ON "support_conversations"("customerId");
CREATE INDEX IF NOT EXISTS "support_conversations_status_lastMessageAt_idx" ON "support_conversations"("status", "lastMessageAt");
CREATE INDEX IF NOT EXISTS "support_conversations_assignedModeratorId_status_idx" ON "support_conversations"("assignedModeratorId", "status");
CREATE INDEX IF NOT EXISTS "support_conversations_lastMessageAt_idx" ON "support_conversations"("lastMessageAt");

CREATE UNIQUE INDEX IF NOT EXISTS "support_messages_clientMessageId_key" ON "support_messages"("clientMessageId");
CREATE INDEX IF NOT EXISTS "support_messages_conversationId_createdAt_idx" ON "support_messages"("conversationId", "createdAt");
CREATE INDEX IF NOT EXISTS "support_messages_conversationId_isReadByCustomer_idx" ON "support_messages"("conversationId", "isReadByCustomer");
CREATE INDEX IF NOT EXISTS "support_messages_conversationId_isReadByStaff_idx" ON "support_messages"("conversationId", "isReadByStaff");
CREATE INDEX IF NOT EXISTS "support_messages_senderId_idx" ON "support_messages"("senderId");

CREATE UNIQUE INDEX IF NOT EXISTS "support_conversation_participants_conversationId_userId_key" ON "support_conversation_participants"("conversationId", "userId");
CREATE INDEX IF NOT EXISTS "support_conversation_participants_userId_idx" ON "support_conversation_participants"("userId");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "support_conversations" ADD CONSTRAINT "support_conversations_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "support_conversations" ADD CONSTRAINT "support_conversations_assignedModeratorId_fkey" FOREIGN KEY ("assignedModeratorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "support_messages" ADD CONSTRAINT "support_messages_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "support_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "support_messages" ADD CONSTRAINT "support_messages_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "support_conversation_participants" ADD CONSTRAINT "support_conversation_participants_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "support_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "support_conversation_participants" ADD CONSTRAINT "support_conversation_participants_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
