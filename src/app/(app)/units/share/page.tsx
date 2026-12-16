import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { unitsFor } from "@/core/accounts";
import { requireUser } from "@/core/auth";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { activeHooks } from "@/modules/hook-registry";
import { ShareForm } from "./parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.units.shareTitle };
}

/**
 * Gemensamma underlag (docs/grunden.md): den ansvariga kopierar det modulerna erbjuder (checklistor,
 * dokumentregistret, arbetsmiljöpolicyn) från den här enheten till andra enheter där hen är ansvarig.
 */
export default async function SharePage() {
  const user = await requireUser({ admin: true });
  const { m, lang } = await getT();
  const u = m.units;
  const targets = (await unitsFor(user.accountId)).filter((r) => r.role === "ADMIN" && r.unitId !== user.unitId).map((r) => ({ unitId: r.unitId, name: r.unitName }));
  const found = await withUnit(user.unitId, () => Promise.all(activeHooks(user).filter((a) => a.hooks.share).map(async (a) => ({ key: a.key, item: await a.hooks.share!.read(lang) }))));
  const items = found.flatMap((f) => (f.item ? [{ key: f.key, label: f.item.label, detail: f.item.detail }] : []));
  return (
    <>
      <Hero eyebrow={u.allTitle} title={u.shareTitle} summary={`${u.shareLead} ${fmt(u.shareFrom, { name: user.unitName })}`}>
        <Link href="/units" className="btn-on-fade">{u.backToUnits}</Link>
      </Hero>
      <section aria-labelledby="share-title" className="card flex flex-col gap-3 p-6">
        <h2 id="share-title" className="h2">{fmt(u.shareFrom, { name: user.unitName })}</h2>
        {targets.length === 0 ? <p className="text-muted">{u.shareNoTargets}</p> : items.length === 0 ? <p className="text-muted">{u.shareNothing}</p> : <div className="max-w-2xl"><ShareForm u={u} items={items} targets={targets} /></div>}
      </section>
    </>
  );
}
