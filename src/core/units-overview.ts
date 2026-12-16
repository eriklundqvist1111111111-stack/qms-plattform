/**
 * Alla enheter på en sida (docs/grunden.md): läget på var och en av personens enheter, de som behöver hjälp
 * först. Rena funktioner, så att de går att testa utan databas.
 */
import type { TodoItem } from "./overview";

export type UnitStatus = {
  unitId: string;
  /** Personens rad på enheten: den man byter till. */
  userId: string;
  name: string;
  role: string;
  /** Det enheten ska göra först (högst tre), som på enhetens egen översikt. */
  todo: TodoItem[];
  /** Hur mycket som brådskar: modulernas brådskande saker och försenade åtgärder. */
  urgent: number;
  late: number;
  open: number;
  /** Kom igång-guiden, eller null när företagets paket inte har någon. */
  guide: { answered: number; total: number } | null;
};

/** En enhet behöver hjälp när något brådskar där. */
export function needsHelp(u: Pick<UnitStatus, "urgent">): boolean {
  return u.urgent > 0;
}

/** De som behöver hjälp först: mest som brådskar, sedan flest öppna åtgärder, sedan namnet. */
export function sortUnits<T extends Pick<UnitStatus, "urgent" | "open" | "name">>(units: T[]): T[] {
  return [...units].sort((a, b) => b.urgent - a.urgent || b.open - a.open || a.name.localeCompare(b.name, "sv"));
}

/** Summan över enheterna, till rubrikfältet och lägesrapporten. */
export function totals(units: Pick<UnitStatus, "urgent" | "late" | "open">[]): { units: number; help: number; urgent: number; late: number; open: number } {
  return { units: units.length, help: units.filter(needsHelp).length, urgent: units.reduce((n, u) => n + u.urgent, 0), late: units.reduce((n, u) => n + u.late, 0), open: units.reduce((n, u) => n + u.open, 0) };
}
