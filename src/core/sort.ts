/**
 * Svensk bokstavsordning efter namn: å, ä och ö kommer sist, i den ordningen. Databasen sorterar inte så
 * (den lägger "Städ" före "Stål"), så listor med namn sorteras här.
 */
export function byName<T extends { name: string }>(list: T[]): T[] {
  return [...list].sort((a, b) => a.name.localeCompare(b.name, "sv"));
}
