import { runDaily } from "@/core/reminder-job";
import { dueItems } from "@/modules/hook-registry";
import { syncUnitGuide } from "@/packs/guide-for";

/**
 * Morgonens körning: påminnelserna (docs/paminnelser.md), och guiden som bockar av det appen ser är gjort
 * (docs/guiden.md). Vercel anropar sidan varje morgon (vercel.json) och skickar
 * med CRON_SECRET. Utan CRON_SECRET går sidan inte att anropa alls.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16 || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Inte tillåtet." }, { status: 401 });
  }
  return Response.json(await runDaily(dueItems, new Date(), (unit, lang) => syncUnitGuide(unit.company, lang)));
}
