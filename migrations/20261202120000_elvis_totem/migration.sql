-- Tótem de bienvenida: configuración (registro único) y visitas registradas en el salón
-- CreateTable
CREATE TABLE "TotemConfig" (
    "id" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "welcomeTitle" TEXT NOT NULL DEFAULT 'Bienvenido a Elvis Automotores',
    "welcomeSubtitle" TEXT NOT NULL DEFAULT 'Tocá la pantalla para avisarnos que llegaste',
    "thankYouMessage" TEXT NOT NULL DEFAULT 'En breve un asesor te atiende. ¡Gracias por venir!',
    "allowDni" BOOLEAN NOT NULL DEFAULT true,
    "allowPhone" BOOLEAN NOT NULL DEFAULT true,
    "allowAnonymous" BOOLEAN NOT NULL DEFAULT true,
    "askName" BOOLEAN NOT NULL DEFAULT true,
    "askVehicle" BOOLEAN NOT NULL DEFAULT true,
    "showTurnNumber" BOOLEAN NOT NULL DEFAULT true,
    "reasonBuyNew" BOOLEAN NOT NULL DEFAULT true,
    "reasonBuyUsed" BOOLEAN NOT NULL DEFAULT true,
    "reasonSellUsed" BOOLEAN NOT NULL DEFAULT true,
    "reasonPlanCanje" BOOLEAN NOT NULL DEFAULT true,
    "reasonTradeNew" BOOLEAN NOT NULL DEFAULT false,
    "reasonFinancing" BOOLEAN NOT NULL DEFAULT true,
    "reasonPickup" BOOLEAN NOT NULL DEFAULT true,
    "reasonAppointment" BOOLEAN NOT NULL DEFAULT true,
    "reasonPaperwork" BOOLEAN NOT NULL DEFAULT false,
    "reasonOther" BOOLEAN NOT NULL DEFAULT true,
    "idleSeconds" INTEGER DEFAULT 45,

    CONSTRAINT "TotemConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TotemVisit" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "turnNumber" INTEGER,
    "identification" TEXT NOT NULL DEFAULT 'anonymous',
    "dni" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "name" TEXT NOT NULL DEFAULT '',
    "reason" TEXT NOT NULL,
    "vehicleDetail" TEXT NOT NULL DEFAULT '',
    "customer" TEXT,
    "previousVisits" INTEGER DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'waiting',
    "attendedBy" TEXT,
    "attendedAt" TIMESTAMP(3),
    "notes" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "TotemVisit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TotemVisit_dni_idx" ON "TotemVisit"("dni");

-- CreateIndex
CREATE INDEX "TotemVisit_phone_idx" ON "TotemVisit"("phone");

-- CreateIndex
CREATE INDEX "TotemVisit_customer_idx" ON "TotemVisit"("customer");

-- CreateIndex
CREATE INDEX "TotemVisit_attendedBy_idx" ON "TotemVisit"("attendedBy");

-- AddForeignKey
ALTER TABLE "TotemVisit" ADD CONSTRAINT "TotemVisit_customer_fkey" FOREIGN KEY ("customer") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TotemVisit" ADD CONSTRAINT "TotemVisit_attendedBy_fkey" FOREIGN KEY ("attendedBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

