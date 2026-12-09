-- Tótem: registro rápido o completo, apellido aparte, apellido en la pantalla de turnos y sonido por lugar.
ALTER TABLE "TotemConfig" ADD COLUMN     "boardSurname" TEXT DEFAULT 'initial',
ADD COLUMN     "registration" TEXT DEFAULT 'quick',
ADD COLUMN     "askSurname" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "TotemLocation" ADD COLUMN     "callSound" TEXT DEFAULT 'default';
ALTER TABLE "TotemConfig" ALTER COLUMN "welcomeSubtitle" SET DEFAULT '';
