-- AlterTable
ALTER TABLE "TotemConfig" ADD COLUMN     "createLead" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "TotemVisit" ADD COLUMN     "lead" TEXT;

-- CreateTable
CREATE TABLE "WebhookEndpoint" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "name" TEXT NOT NULL DEFAULT '',
    "preset" TEXT NOT NULL DEFAULT 'generic',
    "url" TEXT NOT NULL DEFAULT '',
    "events" JSONB DEFAULT '["lead.created","totem.visit.created"]',
    "secret" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "lastEvent" TEXT NOT NULL DEFAULT '',
    "lastStatus" INTEGER,
    "lastError" TEXT NOT NULL DEFAULT '',
    "lastDeliveredAt" TIMESTAMP(3),

    CONSTRAINT "WebhookEndpoint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiProviderConfig" (
    "id" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "provider" TEXT DEFAULT 'openai',
    "baseURL" TEXT NOT NULL DEFAULT '',
    "model" TEXT NOT NULL DEFAULT '',
    "maxTokens" INTEGER DEFAULT 4000,
    "apiKeySealed" TEXT NOT NULL DEFAULT '',
    "apiKeyPreview" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "AiProviderConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TotemVisit_lead_idx" ON "TotemVisit"("lead");

-- AddForeignKey
ALTER TABLE "TotemVisit" ADD CONSTRAINT "TotemVisit_lead_fkey" FOREIGN KEY ("lead") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

