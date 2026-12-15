/**
 * Demons brandskydd. Ligger för sig, utan något som bara går att köra i appen, så att prisma/seed.ts kan
 * använda det vid bygget.
 */
import type { Db } from "@/core/audit";
import { addMonths, fromIso, todayIso } from "@/core/dates";
import type { DemoIds } from "@/core/demo";
import { DEFAULT_CONTENT } from "./defaults";

/**
 * Allt är ifyllt och inget är försenat: delat ansvar med hyresvärden, en utbildning för drygt ett år sedan
 * och en övning i våras, med nästa om ett halvår. Inga åtgärder läggs in, så att demons översikt och
 * handlingsplan är som förut.
 */
export async function demo(db: Db, { people, now }: DemoIds): Promise<void> {
  void people;
  const today = todayIso(now);
  await db.fireInfo.create({
    data: {
      owner: "shared", ownerNote: "Hyresvärden sköter brandlarmet, släckarna och nödbelysningen. Vi sköter utrymningsvägarna, reglerna, utbildningen och övningarna.",
      landlord: "Lindens Fastigheter, 010-555 01 23", leadName: "Johan Berg",
      equipment: "Släckare vid entrén, i verkstaden och på lagret. Brandfilt i lunchrummet. Larmknapp vid båda utgångarna.",
      assembly: "Vid flaggstången på parkeringen.", rules: DEFAULT_CONTENT.rules.sv,
      trainingAt: fromIso(addMonths(today, -14)), trainingNote: "Räddningstjänsten, hela personalen.",
    },
  });
  await db.fireDrill.create({
    data: {
      heldAt: fromIso(addMonths(today, -6)), people: 11, seconds: 165, scenario: "Oanmäld, på förmiddagen.", checks: DEFAULT_CONTENT.drill.map((d) => d.key).filter((k) => k !== "dorrar"),
      wentWell: "Alla visste var återsamlingsplatsen var.", improve: "Dörren till lagret stod öppen. Den som går sist stänger.", nextAt: fromIso(addMonths(today, 6)),
      doneById: people.staff, doneByName: "Johan Berg",
    },
  });
}
