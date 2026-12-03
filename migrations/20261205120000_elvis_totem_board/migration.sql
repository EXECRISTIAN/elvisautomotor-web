-- AlterTable
ALTER TABLE "TotemConfig" ADD COLUMN     "boardActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "boardRecentMinutes" INTEGER DEFAULT 20,
ADD COLUMN     "boardShowAdvisor" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "boardShowNames" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "boardSound" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "boardTitle" TEXT NOT NULL DEFAULT 'Turnos';

-- AlterTable
ALTER TABLE "TotemVisit" ADD COLUMN     "calledAt" TIMESTAMP(3);


-- Visits already called keep their call time.
UPDATE "TotemVisit" SET "calledAt" = "attendedAt" WHERE "status" IN ('attending', 'done') AND "attendedAt" IS NOT NULL;
