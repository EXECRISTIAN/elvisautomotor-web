-- Política de actualización por pantalla de TV (automática o manual, cada cuánto y en qué horario).
ALTER TABLE "TvScreen" ADD COLUMN     "updAuto" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "updEveryHours" INTEGER DEFAULT 6,
ADD COLUMN     "updWhen" TEXT DEFAULT 'window',
ADD COLUMN     "updFrom" TEXT NOT NULL DEFAULT '04:00',
ADD COLUMN     "updTo" TEXT NOT NULL DEFAULT '06:00';
