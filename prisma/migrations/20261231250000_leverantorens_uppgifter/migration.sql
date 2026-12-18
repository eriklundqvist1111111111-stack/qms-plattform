-- CreateTable
CREATE TABLE "ProviderInfo" (
    "id" TEXT NOT NULL DEFAULT 'provider',
    "name" TEXT NOT NULL DEFAULT '',
    "orgNo" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "address" TEXT NOT NULL DEFAULT '',
    "legalOn" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProviderInfo_pkey" PRIMARY KEY ("id")
);

