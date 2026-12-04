-- AlterTable
ALTER TABLE "TotemConfig" ADD COLUMN     "tvAppUpdates" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "tvAutoApprove" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "tvManifestUrl" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "TvScreen" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "name" TEXT NOT NULL DEFAULT 'Pantalla',
    "status" TEXT DEFAULT 'pending',
    "deviceId" TEXT NOT NULL DEFAULT '',
    "pairCode" TEXT NOT NULL DEFAULT '',
    "pairExpiresAt" TIMESTAMP(3),
    "pairSecretHash" TEXT NOT NULL DEFAULT '',
    "tokenHash" TEXT NOT NULL DEFAULT '',
    "view" TEXT DEFAULT 'board',
    "orientation" TEXT DEFAULT 'landscape',
    "theme" TEXT DEFAULT 'dark',
    "colorBg" TEXT NOT NULL DEFAULT '#070707',
    "colorPanel" TEXT NOT NULL DEFAULT '#121212',
    "colorText" TEXT NOT NULL DEFAULT '#f5f3ee',
    "colorAccent" TEXT NOT NULL DEFAULT '#fff459',
    "backgroundMode" TEXT DEFAULT 'none',
    "backgroundUrl" TEXT NOT NULL DEFAULT '',
    "backgroundData" TEXT NOT NULL DEFAULT '',
    "backgroundMime" TEXT NOT NULL DEFAULT '',
    "backgroundDim" INTEGER DEFAULT 55,
    "overscan" INTEGER DEFAULT 0,
    "followAuto" BOOLEAN NOT NULL DEFAULT true,
    "autoConfigVersion" TEXT NOT NULL DEFAULT '',
    "configVersion" INTEGER DEFAULT 1,
    "lastSeenAt" TIMESTAMP(3),
    "lastIp" TEXT NOT NULL DEFAULT '',
    "platform" TEXT NOT NULL DEFAULT '',
    "model" TEXT NOT NULL DEFAULT '',
    "appVersion" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "TvScreen_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TvScreen_deviceId_key" ON "TvScreen"("deviceId");

-- CreateIndex
CREATE INDEX "TvScreen_pairCode_idx" ON "TvScreen"("pairCode");

-- CreateIndex
CREATE INDEX "TvScreen_tokenHash_idx" ON "TvScreen"("tokenHash");

