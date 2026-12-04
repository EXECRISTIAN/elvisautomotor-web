-- Tótem: más formatos de código de turno (separador y dos letras por motivo)
-- AlterTable
ALTER TABLE "TotemConfig" ADD COLUMN     "ticketPrefixes" JSONB DEFAULT '{"buy-new":"NK","buy-used":"US","sell-used":"VT","plan-canje":"PC","trade-new":"EN","financing":"FN","pickup":"RT","appointment":"CT","paperwork":"GS","other":"OT"}',
ADD COLUMN     "ticketSeparator" TEXT NOT NULL DEFAULT 'auto';

