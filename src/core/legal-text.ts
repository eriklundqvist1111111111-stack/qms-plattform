/**
 * Texterna på sidorna Integritet och Villkor (docs/kunder.md), på båda språken. De är skrivna utifrån vad
 * appen faktiskt gör, och är ett UTKAST tills ägaren har fastställt dem på ägarsidan: en jurist ska ha läst
 * dem först. Ändras hur appen hanterar uppgifter (en ny underleverantör, en ny kaka) ändras texten här.
 * `{provider}` byts mot leverantörens namn.
 */
import type { Text } from "./modules";

export type LegalSection = { key: string; title: Text; body: Text[] };

const t = (sv: string, en: string): Text => ({ sv, en });

export const PRIVACY: LegalSection[] = [
  {
    key: "ansvar", title: t("Vem som ansvarar för uppgifterna", "Who is responsible for the data"),
    body: [
      t("Företaget som använder tjänsten bestämmer vad som läggs in, och är personuppgiftsansvarigt för det. {provider} sköter tjänsten åt företaget, som personuppgiftsbiträde.", "The company that uses the service decides what is entered, and is the controller of that data. {provider} runs the service for the company, as a processor."),
      t("Arbetar du på ett företag som använder tjänsten, vänd dig i första hand till den som är ansvarig för systemet hos er.", "If you work at a company that uses the service, turn first to the person in charge of the system at your company."),
    ],
  },
  {
    key: "uppgifter", title: t("Vilka uppgifter som sparas", "What data is stored"),
    body: [
      t("Om den som loggar in: namn, e-postadress, roll, och ett avtryck av lösenordet. Lösenordet sparas aldrig i klartext.", "About those who log in: name, e-mail address, role, and a hash of the password. The password is never stored in plain text."),
      t("Det företaget lägger in: dokumentregister, avvikelser och rapporter, kontroller, risker, åtgärder och annat som hör till de delar företaget har slagit på. Det kan finnas namn i texterna och på bilder, om någon skriver in eller fotograferar det.", "What the company enters: document register, deviations and reports, checks, risks, actions and whatever else belongs to the parts the company has turned on. There may be names in the texts and in photos, if someone writes or photographs them."),
      t("En rapport via QR-kod görs utan inloggning. Den som rapporterar väljer själv om den skriver sitt namn.", "A report by QR code is made without logging in. The person reporting chooses whether to give their name."),
      t("En ändringslogg: vem som har ändrat vad och när. Den går inte att ändra eller ta bort i efterhand, så att det går att visa för en revisor vad som har hänt.", "A change log: who changed what and when. It cannot be changed or removed afterwards, so that an auditor can be shown what has happened."),
      t("Tekniska uppgifter som behövs för driften: när du är inloggad, misslyckade inloggningsförsök, och fel i appen utan något som pekar ut dig.", "Technical data needed to run the service: when you are logged in, failed login attempts, and errors in the app without anything that identifies you."),
    ],
  },
  {
    key: "inte", title: t("Det som inte görs", "What is not done"),
    body: [
      t("Uppgifterna säljs inte och används inte till reklam. Appen har ingen spårning och ingen besöksstatistik från andra företag.", "The data is not sold and is not used for advertising. The app has no tracking and no visitor statistics from other companies."),
      t("Ett företag ser aldrig ett annat företags uppgifter.", "One company never sees another company's data."),
    ],
  },
  {
    key: "var", title: t("Var uppgifterna finns", "Where the data is kept"),
    body: [
      t("Appen, databasen och uppladdade filer ligger på servrar i Frankfurt i Tyskland, inom EU.", "The app, the database and uploaded files are on servers in Frankfurt in Germany, within the EU."),
      t("{provider} anlitar de här underleverantörerna för driften: Vercel (appen och fillagringen), Neon (databasen) och Resend (e-post, för påminnelser och länkar för nytt lösenord).", "{provider} uses these subcontractors to run the service: Vercel (the app and file storage), Neon (the database) and Resend (e-mail, for reminders and links for a new password)."),
    ],
  },
  {
    key: "kakor", title: t("Kakor", "Cookies"),
    body: [
      t("Appen använder bara kakor som behövs för att den ska fungera: en som håller dig inloggad, en som minns språket, och en som minns om menyn är hopfälld. Inga kakor för reklam eller statistik.", "The app only uses cookies that are needed for it to work: one that keeps you logged in, one that remembers the language, and one that remembers whether the menu is collapsed. No cookies for advertising or statistics."),
    ],
  },
  {
    key: "tid", title: t("Hur länge uppgifterna sparas", "How long the data is kept"),
    body: [
      t("Uppgifterna sparas så länge företaget använder tjänsten. Företagets ansvariga kan när som helst hämta ut allt som en fil, under Inställningar.", "The data is kept for as long as the company uses the service. The company's admin can at any time download everything as a file, under Settings."),
      t("När ett företag slutar kan alla dess uppgifter tas bort för gott. Säkerhetskopior hos databasleverantören finns kvar en begränsad tid efter det.", "When a company leaves, all its data can be removed for good. Backups at the database provider remain for a limited time after that."),
    ],
  },
  {
    key: "rattigheter", title: t("Dina rättigheter", "Your rights"),
    body: [
      t("Du har rätt att få veta vilka uppgifter som finns om dig, att få fel rättade, och i vissa fall att få uppgifter borttagna. Vänd dig till den som är ansvarig för systemet på ditt företag, eller till {provider}.", "You have the right to know what data is held about you, to have errors corrected, and in some cases to have data removed. Turn to the person in charge of the system at your company, or to {provider}."),
      t("Är du inte nöjd kan du klaga hos Integritetsskyddsmyndigheten (imy.se).", "If you are not satisfied you can complain to the Swedish Authority for Privacy Protection (imy.se)."),
    ],
  },
  {
    key: "sakerhet", title: t("Säkerhet", "Security"),
    body: [
      t("All trafik till appen är krypterad. Varje företags uppgifter hålls isär av en spärr i appen. Den som vill kan slå på tvåstegsinloggning, och ett företag kan kräva det av sina ansvariga.", "All traffic to the app is encrypted. Each company's data is kept apart by a barrier in the app. Anyone who wants to can turn on two-step login, and a company can require it of its admins."),
    ],
  },
];

export const TERMS: LegalSection[] = [
  {
    key: "tjansten", title: t("Tjänsten", "The service"),
    body: [
      t("{provider} tillhandahåller ett kvalitetssystem på nätet. Företaget väljer vilka delar som ska vara påslagna, och vilka på företaget som får logga in.", "{provider} provides a quality system online. The company chooses which parts are turned on, and who at the company may log in."),
      t("Tjänsten hjälper företaget att hålla ordning. Den ersätter inte företagets eget ansvar enligt lagar, föreskrifter och standarder.", "The service helps the company keep things in order. It does not replace the company's own responsibility under laws, regulations and standards."),
    ],
  },
  {
    key: "konto", title: t("Inloggning", "Logging in"),
    body: [
      t("Varje person har sin egen inloggning. Lösenordet är personligt och får inte delas. Företaget ansvarar för vilka som har inloggning, och för att ta bort den som slutar.", "Each person has their own login. The password is personal and must not be shared. The company is responsible for who has a login, and for removing those who leave."),
    ],
  },
  {
    key: "innehall", title: t("Företagets uppgifter", "The company's data"),
    body: [
      t("Det företaget lägger in tillhör företaget. Företaget kan när som helst hämta ut allt som en fil.", "What the company enters belongs to the company. The company can at any time download everything as a file."),
      t("Företaget ansvarar för att det som läggs in är riktigt och får läggas in, och för att inte lägga in fler personuppgifter än som behövs.", "The company is responsible for what is entered being correct and permitted, and for not entering more personal data than is needed."),
    ],
  },
  {
    key: "anvandning", title: t("Hur tjänsten får användas", "How the service may be used"),
    body: [
      t("Tjänsten får inte användas för att göra intrång, störa driften eller lägga in något olagligt.", "The service may not be used to break in, disturb the operation or enter anything unlawful."),
    ],
  },
  {
    key: "drift", title: t("Drift och ändringar", "Operation and changes"),
    body: [
      t("{provider} arbetar för att tjänsten ska vara tillgänglig och säker, och rättar fel så snart det går. Tjänsten kan vara nere kortare stunder för underhåll.", "{provider} works to keep the service available and secure, and corrects errors as soon as possible. The service may be down for short periods for maintenance."),
      t("Tjänsten utvecklas hela tiden. Större ändringar som påverkar hur företaget arbetar meddelas i förväg.", "The service is developed continuously. Major changes that affect how the company works are announced in advance."),
    ],
  },
  {
    key: "betalning", title: t("Pris och betalning", "Price and payment"),
    body: [
      t("Pris och betalning står i offerten eller avtalet med företaget.", "Price and payment are stated in the quotation or the agreement with the company."),
      t("Betalas inte en faktura kan tjänsten pausas. Då går det att se uppgifterna och hämta ut dem, men inte att lägga in något nytt.", "If an invoice is not paid the service may be paused. The data can then be viewed and downloaded, but nothing new can be entered."),
    ],
  },
  {
    key: "avslut", title: t("När företaget slutar", "When the company leaves"),
    body: [
      t("Företaget kan säga upp tjänsten enligt avtalet. Före avslutet kan företaget hämta ut allt. Därefter tas företagets uppgifter bort.", "The company can cancel the service according to the agreement. Before the end the company can download everything. After that the company's data is removed."),
    ],
  },
  {
    key: "uppgifter", title: t("Personuppgifter", "Personal data"),
    body: [
      t("Hur personuppgifter hanteras står på sidan Integritet. Ett personuppgiftsbiträdesavtal tecknas med företaget.", "How personal data is handled is described on the Privacy page. A data processing agreement is signed with the company."),
    ],
  },
];

/** Byter `{provider}` mot leverantörens namn, eller ett allmänt ord när det inte är ifyllt än. */
export function legalText(text: string, provider: string, fallback: string): string {
  return text.replaceAll("{provider}", provider || fallback);
}
