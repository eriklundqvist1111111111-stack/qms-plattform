/**
 * Områden i Kom igång-guiden som flera paket använder (docs/guiden.md). Nycklarna byts aldrig när
 * frågorna är i bruk.
 */
import type { GuideArea } from "@/core/guide";
import { t } from "../types";

/** Ordning på dokumenten. Inget av det är lagkrav: det är det en kund eller revisor frågar efter (ISO 9001, 7.5). */
export const documentsArea: GuideArea = {
  slug: "dokument",
  name: t("Dokument och rutiner", "Documents and procedures"),
  intro: t("Har ni ordning på era rutiner, så att alla arbetar efter den som gäller?", "Are your procedures in order, so that everyone works to the current one?"),
  questions: [
    {
      key: "dokument.register", priority: 2,
      text: t("Finns en lista över era styrande dokument: policyer, rutiner och instruktioner?", "Is there a list of your controlled documents: policies, procedures and instructions?"),
      action: t("Gör en lista över era styrande dokument", "Make a list of your controlled documents"),
      why: t("Utan en lista vet ingen vilka dokument som finns och vilka som gäller.", "Without a list, nobody knows which documents exist and which ones apply."),
      auto: { fact: "documents.any", text: t("Appen ser att det finns dokument i registret.", "The app can see that there are documents in the register.") },
      link: { href: "/documents", label: t("Öppna registret", "Open the register"), needs: "documents" },
    },
    {
      key: "dokument.gallande", priority: 2,
      text: t("Vet alla var den gällande versionen av en rutin finns?", "Does everyone know where to find the current version of a procedure?"),
      action: t("Bestäm var gällande rutiner finns, och berätta för alla", "Decide where current procedures are kept, and tell everyone"),
      why: t("Gamla versioner i omlopp är en vanlig orsak till fel.", "Old versions in circulation are a common cause of mistakes."),
    },
    {
      key: "dokument.granskning", priority: 3,
      text: t("Granskar ni rutinerna regelbundet, så att de stämmer med hur ni arbetar?", "Do you review the procedures regularly, so that they match how you work?"),
      action: t("Bestäm hur ofta rutinerna ska granskas", "Decide how often the procedures are to be reviewed"),
      why: t("En rutin som inte stämmer med verkligheten följs inte.", "A procedure that does not match reality is not followed."),
    },
    {
      key: "dokument.agare", priority: 3,
      text: t("Har varje dokument en ägare som ansvarar för att det är aktuellt?", "Does every document have an owner who is responsible for keeping it up to date?"),
      action: t("Utse en ägare till varje dokument", "Appoint an owner for every document"),
      why: t("Det som alla äger sköter ingen.", "What everybody owns, nobody looks after."),
    },
    {
      key: "dokument.andringar", priority: 3,
      text: t("Får de som berörs veta när en rutin ändras?", "Are the people concerned told when a procedure changes?"),
      action: t("Bestäm hur ni berättar om ändrade rutiner", "Decide how you tell people about changed procedures"),
      why: t("En ändring som ingen vet om har ingen verkan.", "A change nobody knows about has no effect."),
    },
  ],
};

/** Det som gör resten lättare i appen. Appen ser själv när det är gjort. */
export const appArea: GuideArea = {
  slug: "appen",
  name: t("Kom igång med appen", "Get started with the app"),
  intro: t("Till sist: några saker i appen som gör resten lättare. Appen ser själv när de är gjorda.", "Finally: a few things in the app that make the rest easier. The app can see for itself when they are done."),
  questions: [
    {
      key: "appen.personer", priority: 2,
      text: t("Har de som ska arbeta i appen fått en egen inloggning?", "Do the people who will work in the app have their own login?"),
      action: t("Lägg in de som ska arbeta i appen", "Add the people who will work in the app"),
      why: t("Då kan åtgärder och påminnelser gå till rätt person.", "Then actions and reminders can go to the right person."),
      auto: { fact: "core.people", text: t("Appen ser att fler än en person har inloggning.", "The app can see that more than one person has a login.") },
      link: { href: "/settings", label: t("Lägg till personer", "Add people") },
    },
    {
      key: "appen.platser", priority: 2, needs: "reports",
      text: t("Finns era platser inlagda, så att QR-koderna kan sättas upp?", "Have your places been added, so that the QR codes can be put up?"),
      action: t("Lägg in era platser och skriv ut QR-koderna", "Add your places and print the QR codes"),
      why: t("Med en QR-kod på väggen tar en rapport under en halv minut.", "With a QR code on the wall, a report takes less than half a minute."),
      auto: { fact: "core.places", text: t("Appen ser att det finns platser med QR-kod.", "The app can see that there are places with a QR code.") },
      link: { href: "/settings/places", label: t("Lägg in platser", "Add places") },
    },
    {
      key: "appen.aret", priority: 3, needs: "year",
      text: t("Har ni lagt in det som återkommer i Året, till exempel skyddsronden och den årliga uppföljningen?", "Have you added what recurs to the annual plan, such as the safety inspection and the annual review?"),
      action: t("Lägg in det som återkommer i Året", "Add what recurs to the annual plan"),
      why: t("Då påminner appen i god tid.", "Then the app reminds you in good time."),
      auto: { fact: "year.any", text: t("Appen ser att det finns aktiviteter i Året.", "The app can see that there are activities in the annual plan.") },
      link: { href: "/year/new", label: t("Lägg in en aktivitet", "Add an activity") },
    },
    {
      key: "appen.kontroller", priority: 3, needs: "checks",
      text: t("Har ni lagt in en första checklista för era kontroller eller ronder?", "Have you added a first checklist for your checks or inspections?"),
      action: t("Lägg in en första checklista", "Add a first checklist"),
      why: t("Då görs kontrollen i mobilen, och protokollet sparas av sig självt.", "Then the check is done on the phone, and the record is saved by itself."),
      auto: { fact: "checks.any", text: t("Appen ser att det finns en checklista.", "The app can see that there is a checklist.") },
      link: { href: "/checks/new", label: t("Lägg in en checklista", "Add a checklist") },
    },
  ],
};
