/**
 * Spärren för enheter. Allt som läser eller sparar i databasen går genom Prisma-klienten i db.ts, som
 * har den här spärren. För tabellerna i scoped-models.ts gäller:
 *
 * - läsa, räkna, ändra och ta bort gäller bara den aktuella enhetens rader;
 * - nya rader får den aktuella enheten (koden får inte ange den själv);
 * - en rad kan inte flyttas till en annan enhet.
 *
 * Den aktuella enheten är den som `withUnit` har satt, annars den inloggades enhet. Saknas den
 * stoppas anropet med ett fel i stället för att gälla alla enheter. Publika sidor (t.ex. inbjudan) letar
 * först upp raden med `unscoped` (bara läsa) och fortsätter sedan med `withUnit`.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { PrismaClient } from "@prisma/client";
import { SCOPED_MODELS } from "./scoped-models";
import { hasTrash, hideTrash, seesTrash } from "./trash";

export type Scope = { unitId: string } | { unscoped: true };

export class ScopeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ScopeError";
  }
}

const g = globalThis as unknown as { qmsScope?: AsyncLocalStorage<Scope> };
const storage = (g.qmsScope ??= new AsyncLocalStorage<Scope>());

/** Kör `fn` för enheten: allt den läser och sparar gäller bara enheten. */
export function withUnit<T>(unitId: string, fn: () => Promise<T>): Promise<T> {
  if (!unitId) throw new ScopeError("Enheten saknas.");
  return storage.run({ unitId }, () => Promise.resolve().then(fn));
}

/** Kör `fn` utan enhet, bara för att läsa: t.ex. för att hitta enheten en länk pekar på. */
export function unscoped<T>(fn: () => Promise<T>): Promise<T> {
  return storage.run({ unscoped: true }, () => Promise.resolve().then(fn));
}

const READS = new Set(["findUnique", "findUniqueOrThrow", "findFirst", "findFirstOrThrow", "findMany", "count", "aggregate", "groupBy"]);
const FILTERED_WRITES = new Set(["update", "updateMany", "updateManyAndReturn", "delete", "deleteMany", "upsert"]);
const CREATES = new Set(["create", "createMany", "createManyAndReturn"]);

type Args = Record<string, unknown>;

function isRecord(v: unknown): v is Args {
  return typeof v === "object" && v !== null && !Array.isArray(v) && !(v instanceof Date) && !(v instanceof Uint8Array);
}

/** Argumenten med enheten inlagd. Ren funktion, så att den går att testa utan databas. */
export function scopeArgs(model: string, operation: string, args: Args | undefined, scope: Scope, trash = false): Args | undefined {
  if (!SCOPED_MODELS.has(model)) return args;
  // Papperskorgen (trash.ts): det som är borttaget syns inte, varken med eller utan enhet.
  const visible = (where: Args) => (trash ? where : hideTrash(model, where));
  if ("unscoped" in scope) {
    if (READS.has(operation)) return trash || !hasTrash(model) ? args : { ...(args ?? {}), where: visible(isRecord(args?.where) ? args.where : {}) };
    throw new ScopeError(`${model}.${operation}: utan enhet går det bara att läsa.`);
  }
  const unitId = scope.unitId;
  const out: Args = { ...(args ?? {}) };
  if (READS.has(operation) || FILTERED_WRITES.has(operation)) {
    const where = isRecord(out.where) ? out.where : {};
    out.where = visible({ ...where, unitId });
  }
  if (CREATES.has(operation)) {
    out.data = Array.isArray(out.data) ? out.data.map((d) => createData(model, d, unitId)) : createData(model, out.data, unitId);
  }
  if (operation === "upsert") {
    out.create = createData(model, out.create, unitId);
    out.update = updateData(model, out.update);
  }
  if (operation.startsWith("update")) out.data = updateData(model, out.data);
  return out;
}

function createData(model: string, data: unknown, unitId: string): unknown {
  if (!isRecord(data)) return data;
  if (data.unit !== undefined || (data.unitId !== undefined && data.unitId !== unitId)) {
    throw new ScopeError(`${model}: enheten sätts av spärren, inte av koden.`);
  }
  // Anges en koppling som objekt (t.ex. `responsible: { connect }`) måste enheten också anges så.
  const viaRelation = Object.entries(data).some(([k, v]) => isRecord(v) && ("connect" in v || "create" in v || "connectOrCreate" in v));
  const rest = { ...data };
  delete rest.unitId;
  return viaRelation ? { ...rest, unit: { connect: { id: unitId } } } : { ...rest, unitId };
}

function updateData(model: string, data: unknown): unknown {
  if (!isRecord(data)) return data;
  if (data.unit !== undefined || data.unitId !== undefined) {
    throw new ScopeError(`${model}: en rad kan inte flyttas till en annan enhet.`);
  }
  // Rader som skapas inuti en annan rad (nested create) stöds inte av spärren: skapa dem för sig.
  for (const v of Object.values(data)) {
    if (isRecord(v) && ("create" in v || "createMany" in v || "upsert" in v || "connectOrCreate" in v)) {
      throw new ScopeError(`${model}: skapa rader inuti en ändring stöds inte, skapa dem för sig.`);
    }
  }
  return data;
}

/** Prisma-klienten med spärren. `fallback` ger enheten när anropet inte ligger i `withUnit`. */
export function createScopedClient(fallback?: () => Promise<Scope>) {
  return new PrismaClient().$extends({
    name: "unit-scope",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!SCOPED_MODELS.has(model)) return query(args);
          const scope = storage.getStore() ?? (fallback ? await fallback() : null);
          if (!scope) throw new ScopeError(`${model}.${operation}: ingen enhet vald (withUnit saknas).`);
          if (CREATES.has(operation) || operation === "upsert" || operation.startsWith("update")) {
            checkNestedCreates(model, args as Args);
          }
          return query(scopeArgs(model, operation, args as Args, scope, seesTrash()) as typeof args);
        },
      },
    },
  });
}

/** Nya rader inuti en ny rad (t.ex. en åtgärd inuti en användare) skulle inte få enheten: stoppas. */
function checkNestedCreates(model: string, args: Args) {
  const data = isRecord(args.data) ? args.data : isRecord(args.create) ? args.create : null;
  if (!data) return;
  for (const v of Object.values(data)) {
    if (isRecord(v) && ("create" in v || "createMany" in v || "connectOrCreate" in v)) {
      throw new ScopeError(`${model}: skapa rader inuti en annan rad stöds inte, skapa dem för sig.`);
    }
  }
}
