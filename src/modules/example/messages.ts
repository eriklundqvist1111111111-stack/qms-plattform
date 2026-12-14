import type { Lang } from "@/core/i18n";

/** Modulens egna texter, på båda språken. */
export const messages: Record<Lang, { title: string; lead: string; howTitle: string; how: string; next: string }> = {
  sv: {
    title: "Exempelmodul",
    lead: "Den här sidan finns bara för att visa hur en modul fungerar. Den hör till demon och försvinner när den första riktiga modulen är byggd.",
    howTitle: "Så fungerar en modul",
    how: "En modul har ett eget menyval och egna sidor. Stäng av den under Inställningar › Moduler, så försvinner menyvalet och sidan slutar finnas. Det som är sparat ligger kvar tills modulen slås på igen.",
    next: "Nästa steg i planen är modulerna Dokument och rutiner och Året.",
  },
  en: {
    title: "Example module",
    lead: "This page only exists to show how a module works. It belongs to the demo and goes away when the first real module is built.",
    howTitle: "How a module works",
    how: "A module has its own menu item and its own pages. Turn it off under Settings › Modules, and the menu item disappears and the page stops existing. What is saved stays until the module is turned on again.",
    next: "The next step in the plan is the modules Documents and procedures and The year.",
  },
};
