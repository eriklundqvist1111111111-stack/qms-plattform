/** Det kompetensregistret hakar in i grunden: översikten, menyn, Året, påminnelserna, guiden, ändringsloggen och demon. */
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import { fromIso } from "@/core/dates";
import { expiryChip } from "@/core/expiry";
import { prisma } from "@/core/db";
import { formatDay } from "@/core/format";
import { fmt, MESSAGES, type Lang } from "@/core/i18n";
import { withUnit } from "@/core/scope";
import { warnDaysFor } from "@/core/unit-store";
import { PACKS } from "@/packs/registry";
import { ev, exportColumns, exportDay, exportRange, type ModuleHooks } from "../hooks";
import { competenceContent } from "./content-for";
import { DEFAULT_CONTENT } from "./defaults";
import { messages } from "./messages";
import { introState } from "./rules";
import { demo } from "./setup";
import { expiring, introQrOn, introRunsBetween, loadCompetence } from "./store";

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/** Texten för en punkt i introduktionen, i vilket paket som helst (en nyckel betyder samma sak i alla). */
function introLabel(key: string, lang: Lang): string {
  for (const c of [DEFAULT_CONTENT, ...PACKS.flatMap((p) => (p.content.competence ? [p.content.competence] : []))]) {
    const p = c.intro.find((x) => x.key === key);
    if (p) return p.text[lang];
  }
  return key;
}

/** Meningen och fälten i ändringsloggen för modulens tre tabeller. */
function audit(entry: AuditEntry, lang: Lang): ModuleAudit | null {
  const m = messages[lang];
  const o = obj(entry.oldData);
  const n = obj(entry.newData);
  const op = entry.operation;
  const r = op === "DELETE" ? o : n;
  const day = (v: unknown) => (typeof v === "string" ? v.slice(0, 10) : undefined);
  switch (entry.tableName) {
    case "Staff": {
      const name = s(r.name);
      const intro = op === "UPDATE" && JSON.stringify(o.introDone) !== JSON.stringify(n.introDone);
      const title =
        op === "INSERT" ? fmt(m.auditStaffAdded, { name })
        : op === "DELETE" ? fmt(m.auditStaffRemoved, { name })
        : o.active === true && n.active === false ? fmt(m.auditStaffLeft, { name })
        : o.active === false && n.active === true ? fmt(m.auditStaffBack, { name })
        : intro ? fmt(m.auditIntro, { name })
        : fmt(m.auditStaffChanged, { name });
      return {
        title,
        labels: { name: m.fieldName, title: m.fieldTitle, active: m.fieldActive, introDone: m.fieldIntroDone, introDoneAt: m.fieldIntroDoneAt },
        hidden: ["userId", ...(op === "UPDATE" ? [] : ["name", "introDone"])],
        show: (field, value) => (field === "introDone" && Array.isArray(value) ? value.map((k) => introLabel(String(k), lang)).join("; ") || "–" : undefined),
      };
    }
    case "Skill": {
      const name = s(r.name);
      const title =
        op === "INSERT" ? fmt(m.auditSkillAdded, { name })
        : op === "DELETE" ? fmt(m.auditSkillRemoved, { name })
        : o.active === true && n.active === false ? fmt(m.auditSkillOff, { name })
        : o.active === false && n.active === true ? fmt(m.auditSkillOn, { name })
        : fmt(m.auditSkillChanged, { name });
      return { title, labels: { name: m.fieldName, validMonths: m.fieldValidMonths, forAll: m.fieldForAll, active: m.fieldSkillActive }, hidden: op === "UPDATE" ? [] : ["name"] };
    }
    case "StaffSkill": {
      const who = { skill: s(r.skillName), name: s(r.staffName) };
      return {
        title: fmt(op === "INSERT" ? m.auditRecordAdded : op === "DELETE" ? m.auditRecordRemoved : m.auditRecordChanged, who),
        labels: { takenAt: m.fieldTakenAt, expiresAt: m.fieldExpiresAt, note: m.fieldNote },
        hidden: ["staffId", "skillId", "staffName", "skillName"],
        show: (field, value) => (field === "takenAt" || field === "expiresAt" ? day(value) : undefined),
      };
    }
    case "IntroRun":
      return {
        title: fmt(op === "DELETE" ? m.auditRunRemoved : m.auditRun, { name: s(r.name) }),
        labels: { points: m.fieldPoints, placeName: m.fieldPlace },
        hidden: ["name", "doneAt"],
        show: (field, value) => (field === "points" && Array.isArray(value) ? String(value.length) : undefined),
      };
    case "CompetenceSetup":
      return { title: n.introQr === true ? m.auditQrOn : m.auditQrOff, labels: {}, hidden: ["introQr"] };
    default:
      return null;
  }
}

export const hooks: ModuleHooks = {
  /** Det som har gått ut brådskar: den som saknar ett giltigt intyg får inte göra arbetet. */
  async todo({ user, lang, now }) {
    const m = messages[lang];
    const expired = (await withUnit(user.unitId, async () => expiring(await warnDaysFor(user.unitId)))).filter((e) => e.status.kind === "expired");
    const first = expired[0];
    if (!first) return [];
    if (expired.length === 1) return [{ key: `competence-${first.id}`, title: fmt(m.todoExpiredOne, { skill: first.skill, name: first.name }), text: fmt(m.todoExpiredText, { day: formatDay(fromIso(first.expiresAt), now, lang) }), href: `/competence/${first.staffId}`, urgent: true }];
    return [{ key: "competence-expired", title: fmt(m.todoExpiredMany, { n: expired.length }), text: `${expired.slice(0, 3).map((e) => fmt(m.yearItem, { skill: e.skill, name: e.name })).join(", ")}${expired.length > 3 ? " …" : ""}`, href: "/competence", urgent: true }];
  },

  async badge({ user, lang }) {
    const expired = (await withUnit(user.unitId, async () => expiring(await warnDaysFor(user.unitId)))).filter((e) => e.status.kind === "expired").length;
    return expired ? { count: expired, label: messages[lang].badgeExpired, hot: true } : null;
  },

  /** Det som går ut, i Året, när båda modulerna är på. De trettio som går ut först. */
  async scheduled({ user, lang }) {
    const m = messages[lang];
    const list = await withUnit(user.unitId, async () => expiring(await warnDaysFor(user.unitId)));
    if (list.length === 0) return null;
    return {
      title: m.yearTitle,
      items: list.slice(0, 30).map((e) => ({ key: e.id, name: fmt(m.yearItem, { skill: e.skill, name: e.name }), detail: e.validMonths ? fmt(m.validFor, { n: e.validMonths }) : "", owner: e.name, nextAt: e.expiresAt, href: `/competence/${e.staffId}` })),
    };
  },

  /** Det som går ut, till påminnelserna. Har personen en inloggning går påminnelsen till hen. */
  async due(lang) {
    const m = messages[lang];
    return (await expiring(30)).map((e) => ({ key: `competence:${e.id}`, ownerId: e.userId, title: fmt(m.yearItem, { skill: e.skill, name: e.name }), due: e.expiresAt, source: m.title }));
  },

  audit,

  /** Guiden kan se att introduktionen används: minst en som arbetar här har en klar introduktion. */
  async facts() {
    const [done, qr] = await Promise.all([prisma.staff.count({ where: { active: true, introDoneAt: { not: null } } }), introQrOn()]);
    return [...(done > 0 ? ["competence.intro"] : []), ...(qr ? ["competence.qr"] : [])];
  },

  /** Platsens QR-kod visar "Jag är ny här" bara på de enheter som har slagit på introduktionen via QR-kod. */
  async placeAvailable(place) {
    return withUnit(place.unitId, () => introQrOn());
  },

  /** Underlaget till kravlistorna: att personalen har de kunskaper som behövs, och en introduktion. */
  async evidence({ lang, warnDays }) {
    const m = messages[lang];
    const data = await loadCompetence(warnDays);
    const staff = data.people.filter((p) => p.active);
    if (staff.length === 0) return [ev("competence.records", "missing", m.evNoStaff, "/competence"), ev("competence.intro", "missing", m.evNoStaff, "/competence")];
    const t = data.total;
    const intro = staff.filter((p) => p.introDoneAt).length;
    return [
      t.expired ? ev("competence.records", "missing", fmt(m.evExpired, { n: t.expired }), "/competence") : t.soon + t.missing ? ev("competence.records", "review", fmt(m.evSoon, { soon: t.soon, missing: t.missing }), "/competence") : ev("competence.records", "ok", fmt(m.evOk, { people: staff.length }), "/competence"),
      intro === 0 ? ev("competence.intro", "missing", m.evIntroNone, "/competence") : intro < staff.length ? ev("competence.intro", "review", fmt(m.evIntroSome, { n: intro, total: staff.length }), "/competence") : ev("competence.intro", "ok", fmt(m.evIntroAll, { total: staff.length }), "/competence"),
    ];
  },

  /** Revisionsmappen: vem som har vad och hur länge det gäller, och introduktionerna. Läget som det är nu. */
  async exports(ctx) {
    const m = messages[ctx.lang];
    const words = MESSAGES[ctx.lang].expiry;
    const points = competenceContent(ctx.pack).intro;
    const staff = (await loadCompetence(ctx.warnDays)).people.filter((p) => p.active);
    const runs = await introRunsBetween(exportRange(ctx));
    return [
      {
        name: m.exFile,
        columns: exportColumns(m.exCols, [26, 22, 34, 13, 13, 16, 44]),
        rows: staff.flatMap((p) => p.cells.map((c) => [p.name, p.title || null, c.skillName, c.record ? fromIso(c.record.takenAt) : null, c.record?.expiresAt ? fromIso(c.record.expiresAt) : null, c.status === "missing" ? words.chipMissing : expiryChip(c.status, words), c.record?.note || null])),
      },
      {
        name: m.exFileIntro,
        columns: exportColumns(m.exColsIntro, [26, 22, 16, 16, 13]),
        rows: staff.map((p) => [p.name, p.title || null, introState(points, p.introDone).done, points.length, exportDay(p.introDoneAt)]),
      },
      // Bara när någon har gått igenom listan via QR-koden under perioden.
      ...(runs.length ? [{ name: m.exFileRuns, columns: exportColumns(m.exColsRuns, [14, 28, 10, 26]), rows: runs.map((r) => [exportDay(r.doneAt), r.name, r.points.length, r.placeName || null]) }] : []),
    ];
  },

  demo,
};
