"use server";

import { redirect } from "next/navigation";
import { formObject } from "@/core/form";
import { providerSchema, saveProvider } from "@/core/provider";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { resolveAllErrors, resolveError } from "@/core/alarms";
import { STATUSES } from "@/core/company-status";
import { eraseCompany, setCompanyPlan, setCompanyStatus } from "@/core/company-store";
import { removeModuleRequest } from "@/core/module-requests";
import { planFrom } from "@/core/plan";
import { MODULES } from "@/modules/registry";
import { fromIso } from "@/core/dates";
import { audited } from "@/core/audit";
import { baseUrl } from "@/core/base-url";
import { prisma } from "@/core/db";
import { userForLogin } from "@/core/accounts";
import { createPasswordLink } from "@/core/invitations";
import { unscoped, withUnit } from "@/core/scope";
import { turnOff } from "@/core/two-step";
import { addDemoRequest, createDemoLink, deleteDemoRequest } from "@/core/demo-request-store";
import { demoRequestSchema } from "@/core/demo-requests";
import { moveAllPhotos, photosInDatabase } from "@/modules/reports/photo-store";
import { recordError } from "@/core/alarms";
import { verifyFiles } from "@/core/stored-files";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { WINDOW_MINUTES } from "@/core/login-limit";
import { ownerCodeLogin, ownerLogin, ownerLogout, requireOwner } from "@/core/owner";
import { beginOwnerSetup, cancelOwnerSetup, checkOwnerCode, confirmOwnerSetup, grantOwnerPass, renewOwnerCodes, turnOffOwnerTwoStep } from "@/core/owner-two-step";
import { PACKS } from "@/packs/registry";
import { setUpCompany } from "@/packs/setup";

/** Markerar ett fel i larmen som åtgärdat (docs/sakerhet.md). Händer det igen kommer det tillbaka. */
export async function resolveAlarm(id: string): Promise<void> {
  await requireOwner();
  await resolveError(id);
  revalidatePath("/owner");
}

export async function resolveAllAlarms(): Promise<void> {
  await requireOwner();
  await resolveAllErrors();
  revalidatePath("/owner");
}

/**
 * Provlarmet: ett fel med flit, så att ägaren ser att felsidan visas och att felet hamnar i listan. Felet
 * kastas på riktigt och fångas samma väg som alla andra fel.
 */
export async function testAlarm(): Promise<void> {
  await requireOwner();
  throw new Error("Provlarm från ägarsidan");
}

export type VerifyState = { text: string; bad: boolean } | null;

/**
 * Filkontrollen (docs/fillagring.md): läser varje uppladdad fil och jämför med kontrollsumman i registret. Det
 * är provet att filerna går att läsa tillbaka. Saknas en fil, eller stämmer den inte, går ett larm.
 */
export async function verifyStoredFiles(): Promise<VerifyState> {
  await requireOwner();
  const { m } = await getT();
  const r = await verifyFiles();
  const bad = r.missing.length + r.changed.length > 0;
  if (bad) await recordError({ kind: "action", place: "/owner", message: fmt(m.storage.alarm, { missing: r.missing.length, changed: r.changed.length }) });
  revalidatePath("/owner");
  return { bad, text: bad ? fmt(m.storage.resultBad, { n: r.checked, missing: r.missing.length, changed: r.changed.length }) : fmt(r.added ? m.storage.resultAdded : m.storage.resultOk, { n: r.checked, added: r.added }) };
}

/** Flyttar bilder till ärenden från databasen till fillagringen (docs/fillagring.md), några hundra åt gången. */
export async function movePhotosByOwner(): Promise<VerifyState> {
  await requireOwner();
  const { m } = await getT();
  const moved = await moveAllPhotos();
  revalidatePath("/owner");
  return { bad: false, text: fmt(m.storage.photosMoved, { n: moved, left: await photosInDatabase() }) };
}

export type PlanState = { error?: string; done?: number };

/**
 * Vad som ingår i kundens avtal (src/core/plan.ts, docs/kunder.md): allt, eller de valda modulerna, och var
 * nivån Utökad ingår. Det som inte längre ingår stängs av hos kunden.
 */
export async function saveCompanyPlan(_prev: PlanState, form: FormData): Promise<PlanState> {
  await requireOwner();
  const { m } = await getT();
  const companyId = String(form.get("companyId") ?? "").slice(0, 60);
  const list = (name: string) => form.getAll(name).map((v) => String(v).slice(0, 40));
  const plan = planFrom({ all: form.get("all") === "1", modules: list("module"), extended: list("extended") }, MODULES.filter((mod) => !mod.demoOnly));
  if (!(await setCompanyPlan({ id: null, name: m.twoStep.ownerActor, email: null }, companyId, plan))) return { error: m.owner.planError };
  revalidatePath("/", "layout");
  return { done: Date.now() };
}

/** Ägaren har tagit hand om en fråga om en modul. */
export async function doneModuleRequest(id: string): Promise<void> {
  await requireOwner();
  await removeModuleRequest(String(id).slice(0, 60));
  revalidatePath("/owner", "layout");
}

const StatusInput = z.object({
  companyId: z.string().min(1).max(60),
  status: z.enum(STATUSES),
  until: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
  note: z.string().max(500),
});

/** Uppgifterna om leverantören, till sidorna Villkor, Integritet och Hjälp (docs/kunder.md). */
export async function saveProviderByOwner(_prev: AddState, form: FormData): Promise<AddState> {
  await requireOwner();
  const { m } = await getT();
  const parsed = providerSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: m.owner.providerBad };
  if ((await saveProvider(parsed.data)) === "incomplete") return { error: m.owner.providerIncomplete };
  revalidatePath("/", "layout");
  return { ok: Date.now() };
}

/** Ägaren byter en kunds läge: prov, aktiv, pausad eller avslutad (docs/kunder.md). */
export async function saveCompanyStatus(_prev: AddState, form: FormData): Promise<AddState> {
  await requireOwner();
  const { m } = await getT();
  const parsed = StatusInput.safeParse({ companyId: form.get("companyId"), status: form.get("status"), until: form.get("until") ?? "", note: form.get("note") ?? "" });
  if (!parsed.success) return { error: m.owner.statusErr };
  const d = parsed.data;
  const ok = await setCompanyStatus({ id: null, name: m.twoStep.ownerActor, email: null }, d.companyId, { status: d.status, activeUntil: d.until ? fromIso(d.until) : null, note: d.note });
  if (!ok) return { error: m.owner.statusErr };
  revalidatePath("/owner");
  return { ok: Date.now() };
}

/**
 * En lösenordslänk åt en kund som har glömt sitt lösenord och inte har någon ansvarig att be (docs/kunder.md).
 * Länken visas för ägaren, som skickar den till personen. Loggas på personens enhet, i ägarens namn.
 */
export async function passwordLinkByOwner(_prev: LinkState, form: FormData): Promise<LinkState> {
  await requireOwner();
  const t = (await getT()).m.twoStep;
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const account = email ? await prisma.account.findUnique({ where: { email }, select: { id: true, company: { select: { isDemo: true } } } }) : null;
  // Samma rad som vid inloggning: den enhet personen senast arbetade på, och bara om hen kan logga in.
  const userId = account && !account.company.isDemo ? await userForLogin(account.id) : null;
  const user = userId ? await unscoped(() => prisma.user.findUnique({ where: { id: userId }, select: { unitId: true } })) : null;
  if (!userId || !user) return { error: t.ownerPasswordNone };
  const found = await withUnit(user.unitId, () => audited({ id: null, name: t.ownerActor, email: null }, (db) => createPasswordLink(db, userId)));
  if (!found) return { error: t.ownerPasswordNone };
  return { link: `${await baseUrl()}/invite/${found.token}`, name: found.name, email: found.email };
}

/** Ägaren tar bort ett avslutat företag med alla uppgifter (docs/kunder.md). Namnet ska skrivas av. */
export async function eraseCompanyByOwner(_prev: AddState, form: FormData): Promise<AddState> {
  await requireOwner();
  const o = (await getT()).m.owner;
  const result = await eraseCompany(String(form.get("companyId") ?? "").slice(0, 60), String(form.get("name") ?? "").slice(0, 200));
  if (result === "name") return { error: o.eraseErrName };
  if (result !== "ok") return { error: o.eraseErr };
  revalidatePath("/owner");
  // Från kundens egen sida: den finns inte längre, så tillbaka till listan.
  if (form.get("back")) redirect("/owner?tab=customers");
  return { ok: Date.now() };
}

export type KeyState = { error?: string };
export type ResetState = { error?: string; done?: string };

/**
 * Stänger av tvåstegsinloggningen för en person som har tappat mobilen och inte har någon annan ansvarig
 * att be (docs/sakerhet.md). Loggas på personens enhet.
 */
export async function resetTwoStepByOwner(_prev: ResetState, form: FormData): Promise<ResetState> {
  await requireOwner();
  const t = (await getT()).m.twoStep;
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const account = email ? await prisma.account.findUnique({ where: { email }, select: { id: true, twoStepAt: true, users: { select: { unitId: true }, take: 1 } } }) : null;
  const unitId = account?.users[0]?.unitId;
  if (!account || !account.twoStepAt || !unitId) return { error: t.ownerNone };
  await withUnit(unitId, () => audited({ id: null, name: t.ownerActor, email: null }, (db) => turnOff(db, account.id)));
  return { done: fmt(t.ownerDone, { email }) };
}
export type LinkState = { error?: string; link?: string; name?: string; email?: string };
export type AddState = { error?: string; ok?: number };
export type CompanyState = { error?: string; link?: string; name?: string; email?: string; company?: string };

/** Öppnar ägarsidan med nyckeln. Fem fel på en kvart låser den en stund. */
export async function openOwner(_prev: KeyState, form: FormData): Promise<KeyState> {
  const o = (await getT()).m.owner;
  const result = await ownerLogin(String(form.get("key") ?? ""));
  if (result === "ok") {
    revalidatePath("/owner");
    return {};
  }
  return { error: result === "locked" ? fmt(o.locked, { minutes: WINDOW_MINUTES }) : result === "off" ? o.notSet : o.wrongKey };
}

/** Andra steget (docs/sakerhet.md): koden från appen, efter nyckeln. */
export async function openOwnerCode(_prev: KeyState, form: FormData): Promise<KeyState> {
  const { m } = await getT();
  const result = await ownerCodeLogin(String(form.get("code") ?? ""));
  revalidatePath("/owner");
  if (result === "ok" || result === "closed") return {};
  return { error: result === "locked" ? fmt(m.owner.locked, { minutes: WINDOW_MINUTES }) : m.login.codeWrong };
}

export type OwnerStepState = { error?: string; codes?: string[] };

export async function startOwnerTwoStep(): Promise<void> {
  await requireOwner();
  await beginOwnerSetup();
  revalidatePath("/owner");
}

export async function cancelOwnerTwoStep(): Promise<void> {
  await requireOwner();
  await cancelOwnerSetup();
  revalidatePath("/owner");
}

/** Bekräftar med en kod från appen. Den här webbläsaren är sedan öppen: den har visat både nyckeln och koden. */
export async function confirmOwnerTwoStep(_prev: OwnerStepState, form: FormData): Promise<OwnerStepState> {
  await requireOwner();
  const codes = await confirmOwnerSetup(String(form.get("code") ?? ""));
  if (!codes) return { error: (await getT()).m.twoStep.errCode };
  await grantOwnerPass();
  revalidatePath("/owner");
  return { codes };
}

export async function renewOwnerTwoStepCodes(_prev: OwnerStepState, form: FormData): Promise<OwnerStepState> {
  await requireOwner();
  if ((await checkOwnerCode(String(form.get("code") ?? ""))) !== "app") return { error: (await getT()).m.twoStep.errCode };
  const codes = await renewOwnerCodes();
  revalidatePath("/owner");
  return { codes };
}

export async function turnOffOwnerStep(_prev: OwnerStepState, form: FormData): Promise<OwnerStepState> {
  await requireOwner();
  if (!(await checkOwnerCode(String(form.get("code") ?? "")))) return { error: (await getT()).m.twoStep.errCode };
  await turnOffOwnerTwoStep();
  revalidatePath("/owner");
  return {};
}

export async function lockOwner(): Promise<void> {
  await ownerLogout();
  revalidatePath("/owner");
}

/** Skapar en personlig demolänk. Den visas bara nu: i databasen finns bara en hash. */
export async function makeDemoLink(id: string, _prev: LinkState): Promise<LinkState> {
  await requireOwner();
  const created = await createDemoLink(id);
  if (!created) return { error: (await getT()).m.owner.gone };
  revalidatePath("/owner");
  return { link: `${await baseUrl()}/demo/${created.token}`, name: created.name, email: created.email };
}

export async function removeDemoRequest(id: string): Promise<void> {
  await requireOwner();
  await deleteDemoRequest(id);
  revalidatePath("/owner");
}

/** Ägaren lägger in någon själv, t.ex. efter ett samtal. */
export async function addByOwner(_prev: AddState, form: FormData): Promise<AddState> {
  await requireOwner();
  const { m, lang } = await getT();
  const parsed = demoRequestSchema.safeParse({ name: form.get("name"), company: form.get("company"), email: form.get("email") });
  if (!parsed.success) return { error: m.start.demoErr };
  await addDemoRequest(parsed.data, { language: lang === "en" ? "EN" : "SV", limit: false });
  revalidatePath("/owner");
  return { ok: Date.now() };
}

const NewCompany = z.object({
  company: z.string().trim().min(2).max(120),
  name: z.string().trim().min(2).max(100),
  // Mellanslag runt om tas bort före kontrollen, så att en inklistrad adress går igenom.
  email: z.string().trim().toLowerCase().max(200).pipe(z.email()),
  pack: z.string().refine((k) => PACKS.some((p) => p.key === k)),
  language: z.enum(["sv", "en"]),
});

/**
 * Lägger upp ett nytt företag med sitt paket (docs/moduler.md). Länken där den ansvariga väljer sitt
 * lösenord visas bara nu: i databasen finns bara en hash.
 */
export async function createCompanyByOwner(_prev: CompanyState, form: FormData): Promise<CompanyState> {
  await requireOwner();
  const o = (await getT()).m.owner;
  const parsed = NewCompany.safeParse({ company: form.get("company"), name: form.get("name"), email: form.get("email"), pack: form.get("pack"), language: form.get("language") });
  if (!parsed.success) return { error: o.errCompany };
  const d = parsed.data;
  const made = await setUpCompany({ company: d.company, name: d.name, email: d.email, pack: d.pack, language: d.language === "en" ? "EN" : "SV" });
  if (!made.ok) return { error: o.errEmailUsed };
  revalidatePath("/owner");
  return { link: `${await baseUrl()}/invite/${made.token}`, name: d.name, email: d.email, company: d.company };
}
