-- Tótem: código de turno estilo banco (solo número, letra por motivo o código aleatorio)
-- AlterTable
ALTER TABLE "TotemConfig" ADD COLUMN     "ticketDigits" INTEGER DEFAULT 3,
ADD COLUMN     "ticketFormat" TEXT NOT NULL DEFAULT 'reason-letter',
ADD COLUMN     "ticketLetters" JSONB DEFAULT '{"buy-new":"A","buy-used":"B","sell-used":"C","plan-canje":"D","trade-new":"E","financing":"F","pickup":"G","appointment":"H","paperwork":"J","other":"K"}',
ADD COLUMN     "ticketType" TEXT NOT NULL DEFAULT 'alphanumeric';

-- AlterTable
ALTER TABLE "TotemVisit" ADD COLUMN     "ticketCode" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "ticketSeries" TEXT NOT NULL DEFAULT '';

