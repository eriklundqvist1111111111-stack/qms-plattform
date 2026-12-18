/**
 * Uppgifterna om den som tillhandahåller tjänsten (docs/kunder.md): namn, organisationsnummer och hur man når
 * supporten. Ägaren fyller i dem på ägarsidan, och de står på sidorna Villkor, Integritet och Hjälp. En enda
 * rad, gemensam för alla företag.
 */
import "server-only";
import { z } from "zod";
import { prisma } from "./db";
import { unscoped } from "./scope";

export type Provider = { name: string; orgNo: string; email: string; phone: string; address: string; legalOn: boolean };

const EMPTY: Provider = { name: "", orgNo: "", email: "", phone: "", address: "", legalOn: false };
const ID = "provider";

export const providerSchema = z.object({
  name: z.string().trim().max(120).default(""),
  orgNo: z.string().trim().max(40).default(""),
  email: z.union([z.literal(""), z.string().trim().email().max(200)]).default(""),
  phone: z.string().trim().max(40).default(""),
  address: z.string().trim().max(300).default(""),
  legalOn: z.string().optional().transform((v) => v === "on" || v === "1"),
});

export async function getProvider(): Promise<Provider> {
  const row = await unscoped(() => prisma.providerInfo.findUnique({ where: { id: ID }, select: { name: true, orgNo: true, email: true, phone: true, address: true, legalOn: true } }));
  return row ?? EMPTY;
}

/** Sparar uppgifterna. Villkoren kan inte fastställas utan ett namn och en adress att nå supporten på. */
export async function saveProvider(input: Provider): Promise<"ok" | "incomplete"> {
  if (input.legalOn && (!input.name || !input.email)) return "incomplete";
  await unscoped(() => prisma.providerInfo.upsert({ where: { id: ID }, create: { id: ID, ...input }, update: input }));
  return "ok";
}
