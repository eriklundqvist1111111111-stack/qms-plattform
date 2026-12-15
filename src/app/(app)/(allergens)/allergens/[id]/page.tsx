import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Hero } from "@/components/app/hero";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { ALLERGENS } from "@/modules/allergens/list";
import { messages } from "@/modules/allergens/messages";
import { loadAllergens } from "@/modules/allergens/store";
import { requireModule } from "@/modules/guard";
import { DishForm, RemoveDish } from "../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].editDish };
}

/** Ändra en rätt, eller ta bort den. Alla som kan skriva. */
export default async function DishPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("allergens", { write: true });
  const { lang } = await getT();
  const m = messages[lang];
  const { id } = await params;
  const { dishes } = await withUnit(user.unitId, () => loadAllergens());
  const dish = dishes.find((d) => d.id === id);
  if (!dish) notFound();
  const options = ALLERGENS.map((a) => ({ key: a.key, name: a.name[lang], detail: a.detail?.[lang] ?? "" }));
  const headings = [...new Set(dishes.map((d) => d.heading).filter(Boolean))];
  return (
    <>
      <Hero eyebrow={m.title} title={dish.name} summary={m.editDish}>
        <Link href="/allergens" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <section className="card flex flex-col gap-3 p-6">
        <DishForm m={m} options={options} headings={headings} dish={{ id: dish.id, name: dish.name, heading: dish.heading, allergens: dish.allergens, guestNote: dish.guestNote }} />
        <RemoveDish m={m} id={dish.id} />
      </section>
    </>
  );
}
