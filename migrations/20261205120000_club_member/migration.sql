-- Club de miembros: membresía vigente hasta esta fecha
ALTER TABLE "User" ADD COLUMN "clubMemberUntil" TIMESTAMP(3);
