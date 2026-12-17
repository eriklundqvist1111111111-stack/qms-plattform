"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { addPerson } from "@/core/accounts";
import { actorOf, asUser } from "@/core/audit";
import { endOtherSessions, requireUser } from "@/core/auth";
import { fmt } from "@/core/i18n";
import { isLocked, recordFailure, WINDOW_MINUTES } from "@/core/login-limit";
import { hashPassword, MIN_PASSWORD_LENGTH, verifyPassword } from "@/core/password";
import { baseUrl } from "@/core/base-url";
import { prisma } from "@/core/db";
import { getT } from "@/core/i18n/server";
import { createInvitation, createPasswordLink } from "@/core/invitations";
import { LOGO_MAX_BYTES, logoType } from "@/core/logo";
import { removeLogo, saveLogo } from "@/core/logo-store";
import { turnOff } from "@/core/two-step";
import { themeOf, themeProblems, type ThemeColors } from "@/core/theme";

export type InviteState = { error?: string; link?: string; name?: string; added?: string; password?: boolean };

const NewUser = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().trim().toLowerCase().max(200),
  role: z.enum(["ADMIN", "STAFF", "SAFETY_REP", "READER"]),
});

/**
 * Bjuder in en ny användare. Länken visas för den ansvariga, som skickar den vidare. Har personen redan
 * en inloggning i företaget får hen tillgång direkt, utan länk.
 */
export async function inviteUser(_prev: InviteState, form: FormData): Promise<InviteState> {
  const admin = await requireUser({ admin: true });
  const s = (await getT()).m.settings;
  if (admin.isDemo) return { error: s.errDemoInvite };
  const parsed = NewUser.safeParse({ name: form.get("name"), email: String(form.get("email") ?? "").trim(), role: form.get("role") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.path[0] === "email" ? s.errEmail : s.errName };
  try {
    const added = await addPerson(actorOf(admin), admin.unitId, parsed.data);
    if (!added.ok) return { error: added.error === "email-used" ? s.errEmailUsed : s.errAlreadyHere };
    revalidatePath("/settings");
    if (!added.needsPassword) return { added: parsed.data.name };
    // Inget lösenord ännu: användaren väljer det via länken.
    const token = await asUser(admin, (db) => createInvitation(db, added.userId));
    return { link: `${await baseUrl()}/invite/${token}`, name: parsed.data.name };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { error: s.errEmailUsed };
    throw e;
  }
}

/** Ny länk till någon som inte har valt lösenord än. */
export async function reinviteUser(userId: string, _prev: InviteState): Promise<InviteState> {
  const admin = await requireUser({ admin: true });
  const s = (await getT()).m.settings;
  if (admin.isDemo) return { error: s.errDemoInvite };
  const found = await asUser(admin, async (db) => {
    const user = await db.user.findFirst({ where: { id: userId, readLink: null, account: { passwordHash: "" } }, select: { id: true, name: true } });
    return user ? { token: await createInvitation(db, user.id), name: user.name } : null;
  });
  if (!found) return { error: s.errHasPassword };
  return { link: `${await baseUrl()}/invite/${found.token}`, name: found.name };
}

/**
 * En länk där någon på enheten väljer ett nytt lösenord (docs/kunder.md), för den som har glömt sitt. Länken
 * visas för den ansvariga, som skickar den vidare. Den tar inte personen förbi tvåstegsinloggningen.
 */
export async function passwordLink(userId: string, _prev: InviteState): Promise<InviteState> {
  const admin = await requireUser({ admin: true });
  const s = (await getT()).m.settings;
  if (admin.isDemo) return { error: s.errDemoInvite };
  if (userId === admin.id) return { error: s.errPasswordLink };
  const found = await asUser(admin, (db) => createPasswordLink(db, userId));
  if (!found) return { error: s.errPasswordLink };
  return { link: `${await baseUrl()}/invite/${found.token}`, name: found.name, password: true };
}

/** Stänger av eller sätter på en användare på enheten. Ingen kan stänga av sig själv. */
export async function setUserActive(userId: string, active: boolean): Promise<void> {
  const admin = await requireUser({ admin: true });
  if (userId === admin.id) return;
  // En läslänks användare sköts genom länken: den ska aldrig kunna sättas på som en vanlig användare.
  const n = await asUser(admin, (db) => db.user.updateMany({ where: { id: userId, readLink: null }, data: { active } }));
  // Sessionerna är en gemensam tabell: ta bara bort dem när användaren fanns på enheten.
  if (n.count && !active) await prisma.session.deleteMany({ where: { userId } });
  revalidatePath("/settings");
}

/** Företaget kräver tvåstegsinloggning av sina ansvariga (docs/sakerhet.md). Den som slår på kravet ska ha det själv. */
export async function setRequireTwoStep(on: boolean): Promise<void> {
  const admin = await requireUser({ admin: true });
  if (admin.isDemo || (on && !admin.twoStep)) return;
  await asUser(admin, (db) => db.company.update({ where: { id: admin.companyId }, data: { requireTwoStep: on } }));
  revalidatePath("/settings");
}

/** Den ansvariga stänger av tvåstegsinloggningen för någon annan på enheten, t.ex. efter en tappad mobil. */
export async function resetTwoStep(userId: string): Promise<void> {
  const admin = await requireUser({ admin: true });
  if (userId === admin.id) return;
  await asUser(admin, async (db) => {
    const found = await db.user.findFirst({ where: { id: userId, readLink: null }, select: { accountId: true } });
    if (found) await turnOff(db, found.accountId);
  });
  revalidatePath("/settings");
}

export type SaveState = { error?: string; ok?: number };

const CompanyFields = z.object({
  name: z.string().trim().min(2).max(100),
  unitName: z.string().trim().min(2).max(100),
  language: z.enum(["SV", "EN"]),
});

/** Företagets namn, enhetens namn och språket i appen. */
export async function saveCompany(_prev: SaveState, form: FormData): Promise<SaveState> {
  const admin = await requireUser({ admin: true });
  const parsed = CompanyFields.safeParse({ name: form.get("name"), unitName: form.get("unitName"), language: form.get("language") });
  if (!parsed.success) return { error: (await getT()).m.settings.errName };
  // Företaget och enheten är gemensamma tabeller: de pekas ut med den inloggades egna id:n.
  await asUser(admin, async (db) => {
    await db.company.update({ where: { id: admin.companyId }, data: { name: parsed.data.name, language: parsed.data.language } });
    await db.unit.update({ where: { id: admin.unitId }, data: { name: parsed.data.unitName } });
  });
  revalidatePath("/", "layout");
  return { ok: Date.now() };
}

/** Hur många dagar i förväg något visas som Snart. Gäller enheten: åtgärderna och alla moduler med datum. */
export async function saveWarnDays(_prev: SaveState, form: FormData): Promise<SaveState> {
  const admin = await requireUser({ admin: true });
  const days = z.coerce.number().int().min(1).max(365).safeParse(form.get("warnDays"));
  if (!days.success) return { error: (await getT()).m.settings.errWarnDays };
  await asUser(admin, (db) => db.unit.update({ where: { id: admin.unitId }, data: { warnDays: days.data } }));
  revalidatePath("/", "layout");
  return { ok: Date.now() };
}

/**
 * Den inloggade byter sitt eget lösenord (docs/kunder.md). Det gamla lösenordet krävs, och fel gamla lösenord
 * räknas som ett misslyckat inloggningsförsök. Personen loggas ut överallt annars.
 */
export async function changePassword(_prev: SaveState, form: FormData): Promise<SaveState> {
  const user = await requireUser();
  const { m } = await getT();
  const s = m.settings;
  if (user.isDemo || user.readLinkUntil !== null) return { error: s.errPasswordDemo };
  const current = String(form.get("current") ?? "");
  const password = String(form.get("password") ?? "");
  const again = String(form.get("again") ?? "");
  if (await isLocked(user.email)) return { error: fmt(m.login.locked, { minutes: WINDOW_MINUTES }) };
  const account = await prisma.account.findUnique({ where: { id: user.accountId }, select: { passwordHash: true } });
  if (!account || !account.passwordHash || !(await verifyPassword(account.passwordHash, current))) {
    await recordFailure(user.email);
    return { error: s.errPasswordCurrent };
  }
  if (password.length < MIN_PASSWORD_LENGTH) return { error: fmt(m.invite.tooShort, { n: MIN_PASSWORD_LENGTH }) };
  if (password !== again) return { error: m.invite.mismatch };
  if (password === current) return { error: s.errPasswordSame };
  const passwordHash = await hashPassword(password);
  await asUser(user, (db) => db.account.update({ where: { id: user.accountId }, data: { passwordHash } }));
  await endOtherSessions(user.accountId);
  return { ok: Date.now() };
}

/** Vad den inloggade själv vill ha via e-post. Alla får ändra sina egna val, även läsaren. */
export async function saveNotify(_prev: SaveState, form: FormData): Promise<SaveState> {
  const user = await requireUser();
  const on = (name: string) => form.get(name) === "1";
  await asUser(user, (db) => db.user.updateMany({ where: { id: user.id }, data: { notifyReminders: on("notifyReminders"), notifyWeekly: on("notifyWeekly"), notifyReports: on("notifyReports") } }));
  revalidatePath("/settings");
  return { ok: Date.now() };
}

/** Företagets logotyp. Bilden är redan förminskad i webbläsaren; här kontrolleras att den verkligen är en bild. */
export async function uploadLogo(_prev: SaveState, form: FormData): Promise<SaveState> {
  const admin = await requireUser({ admin: true });
  const s = (await getT()).m.settings;
  const file = form.get("logo");
  if (!(file instanceof File) || file.size === 0) return { error: s.errLogoMissing };
  if (file.size > LOGO_MAX_BYTES) return { error: s.errLogoSize };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = logoType(bytes);
  if (!type) return { error: s.errLogoType };
  await asUser(admin, (db) => saveLogo(db, admin.companyId, type, bytes));
  revalidatePath("/", "layout");
  return { ok: Date.now() };
}

export async function deleteLogo(): Promise<void> {
  const admin = await requireUser({ admin: true });
  await asUser(admin, (db) => removeLogo(db, admin.companyId));
  revalidatePath("/", "layout");
}

/** Företagets utseende: huvudfärg, toning, accent och typsnitt, eller standarden. Färger som vit text inte går att läsa på sparas inte. */
export async function saveTheme(_prev: SaveState, form: FormData): Promise<SaveState> {
  const admin = await requireUser({ admin: true });
  const s = (await getT()).m.settings;
  let theme: ThemeColors | null = null;
  if (form.get("standard") !== "1") {
    const input = { brand: form.get("brand"), from: form.get("from"), to: form.get("to"), accent: form.get("accent"), font: form.get("font") };
    const problem = themeProblems(input)[0];
    theme = themeOf(input);
    if (problem || !theme) {
      return { error: problem === "brand-too-light" ? s.errBrandLight : problem === "from-too-light" ? s.errFromLight : problem === "to-too-light" ? s.errToLight : s.errColor };
    }
  }
  await asUser(admin, (db) => db.company.update({ where: { id: admin.companyId }, data: { theme: theme ?? Prisma.DbNull } }));
  revalidatePath("/", "layout");
  return { ok: Date.now() };
}
