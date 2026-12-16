-- CreateTable
CREATE TABLE "OwnerTwoStep" (
    "id" TEXT NOT NULL DEFAULT 'owner',
    "secret" TEXT NOT NULL,
    "lastCounter" INTEGER NOT NULL DEFAULT 0,
    "confirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OwnerTwoStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OwnerCode" (
    "id" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OwnerCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OwnerPass" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OwnerPass_pkey" PRIMARY KEY ("id")
);

