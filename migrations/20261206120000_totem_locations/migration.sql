-- AlterTable
ALTER TABLE "TotemConfig" ADD COLUMN     "callRepeat" INTEGER DEFAULT 1,
ADD COLUMN     "callSound" TEXT DEFAULT 'chime',
ADD COLUMN     "callSoundUrl" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "callVolume" INTEGER DEFAULT 80,
ADD COLUMN     "learnRoutes" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "locationsEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "screenTemplate" TEXT NOT NULL DEFAULT '[Acercate a {lugar}.][ Te atiende {asesor}.]',
ADD COLUMN     "showDirections" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "ttsBaseURL" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "ttsKeyPreview" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "ttsKeySealed" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "ttsModel" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "ttsProvider" TEXT DEFAULT 'openai',
ADD COLUMN     "ttsRegion" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "ttsVoice" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "voiceAiInstructions" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "voiceMode" TEXT DEFAULT 'browser',
ADD COLUMN     "voiceTemplate" TEXT NOT NULL DEFAULT 'Turno {codigo}.[ {nombre},] [por favor, acercate a {lugar}.][ {indicaciones}]',
ADD COLUMN     "voiceTextMode" TEXT DEFAULT 'template';

-- AlterTable
ALTER TABLE "TotemVisit" ADD COLUMN     "announcementAudioKey" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "announcementText" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "location" TEXT;

-- CreateTable
CREATE TABLE "TotemLocation" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "name" TEXT NOT NULL DEFAULT '',
    "directions" TEXT NOT NULL DEFAULT '',
    "showDirections" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER DEFAULT 0,

    CONSTRAINT "TotemLocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TotemVisitStep" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "visit" TEXT,
    "location" TEXT,
    "locationName" TEXT NOT NULL DEFAULT '',
    "reason" TEXT NOT NULL DEFAULT '',
    "calledBy" TEXT,
    "calledAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "outcome" TEXT DEFAULT 'open',

    CONSTRAINT "TotemVisitStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TotemVoiceClip" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "key" TEXT NOT NULL DEFAULT '',
    "kind" TEXT DEFAULT 'audio',
    "text" TEXT NOT NULL DEFAULT '',
    "provider" TEXT NOT NULL DEFAULT '',
    "mime" TEXT NOT NULL DEFAULT '',
    "audioBase64" TEXT NOT NULL DEFAULT '',
    "uses" INTEGER DEFAULT 0,

    CONSTRAINT "TotemVoiceClip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_TotemLocation_staff" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_TotemLocation_staff_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "TotemVisitStep_visit_idx" ON "TotemVisitStep"("visit");

-- CreateIndex
CREATE INDEX "TotemVisitStep_location_idx" ON "TotemVisitStep"("location");

-- CreateIndex
CREATE INDEX "TotemVisitStep_calledBy_idx" ON "TotemVisitStep"("calledBy");

-- CreateIndex
CREATE UNIQUE INDEX "TotemVoiceClip_key_key" ON "TotemVoiceClip"("key");

-- CreateIndex
CREATE INDEX "_TotemLocation_staff_B_index" ON "_TotemLocation_staff"("B");

-- CreateIndex
CREATE INDEX "TotemVisit_location_idx" ON "TotemVisit"("location");

-- AddForeignKey
ALTER TABLE "TotemVisit" ADD CONSTRAINT "TotemVisit_location_fkey" FOREIGN KEY ("location") REFERENCES "TotemLocation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TotemVisitStep" ADD CONSTRAINT "TotemVisitStep_visit_fkey" FOREIGN KEY ("visit") REFERENCES "TotemVisit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TotemVisitStep" ADD CONSTRAINT "TotemVisitStep_location_fkey" FOREIGN KEY ("location") REFERENCES "TotemLocation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TotemVisitStep" ADD CONSTRAINT "TotemVisitStep_calledBy_fkey" FOREIGN KEY ("calledBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_TotemLocation_staff" ADD CONSTRAINT "_TotemLocation_staff_A_fkey" FOREIGN KEY ("A") REFERENCES "TotemLocation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_TotemLocation_staff" ADD CONSTRAINT "_TotemLocation_staff_B_fkey" FOREIGN KEY ("B") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

