-- Företagets utseende sparas som en uppsättning (huvudfärg, toning, accent, typsnitt) i stället för två färger
-- (docs/utseende.md). De två gamla kolumnerna hann aldrig användas av någon kund.
/*
  Warnings:

  - You are about to drop the column `brandColor` on the `Company` table. All the data in the column will be lost.
  - You are about to drop the column `navColor` on the `Company` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Company" DROP COLUMN "brandColor",
DROP COLUMN "navColor",
ADD COLUMN     "theme" JSONB;
