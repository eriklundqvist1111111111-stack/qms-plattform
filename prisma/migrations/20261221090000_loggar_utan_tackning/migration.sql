-- Loggar utan täckning (docs/loggar.md): ett id från mobilen, så att samma mätvärde ur kön inte sparas två gånger.
-- AlterTable
ALTER TABLE "LogReading" ADD COLUMN     "clientId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "LogReading_unitId_clientId_key" ON "LogReading"("unitId", "clientId");

