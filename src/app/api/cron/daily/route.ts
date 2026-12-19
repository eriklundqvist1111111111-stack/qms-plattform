import { DAILY_JOB, jobFailed, jobOk } from "@/core/alarms";
import { runDaily } from "@/core/reminder-job";
import { purgeReleased } from "@/core/stored-files";
import { dueItems, purgeTrash } from "@/modules/hook-registry";
import { movePhotos } from "@/modules/reports/photo-store";
import { syncUnitGuide } from "@/packs/guide-for";

/**
 * Morgonens körning: påminnelserna (docs/paminnelser.md), guiden som bockar av det appen ser är gjort
 * (docs/guiden.md), och papperskorgen som rensas efter 30 dagar (docs/papperskorg.md). Vercel anropar sidan varje morgon (vercel.json) och skickar
 * med CRON_SECRET. Utan CRON_SECRET går sidan inte att anropa alls.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16 || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Inte tillåtet." }, { status: 401 });
  }
  // Larmen (docs/sakerhet.md): ägarsidan visar när körningen senast gick bra, och ett fel sparas.
  try {
    const now = new Date();
    // Före påminnelserna: guiden bockar av det som är gjort, och papperskorgen rensas (docs/papperskorg.md).
    const result = await runDaily(dueItems, now, async (unit, lang) => {
      await syncUnitGuide(unit.company, lang);
      await purgeTrash(now);
      // Raderade filer tas bort ur lagret när de har legat kvar så länge som är bestämt (docs/fillagring.md).
      await purgeReleased(now);
      // Bilder från tiden innan de låg i fillagringen flyttas dit, några åt gången.
      await movePhotos();
    });
    await jobOk(DAILY_JOB);
    return Response.json(result);
  } catch (e) {
    await jobFailed(DAILY_JOB, e);
    return Response.json({ error: "Körningen gick fel." }, { status: 500 });
  }
}
