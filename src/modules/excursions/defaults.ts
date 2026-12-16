/**
 * Modulens eget innehåll, hämtat från förskoleappen (docs/utflykter.md): vanliga risker på ett utflyktsmål
 * och kontrollen före avfärd. Det är förslag och god praxis, inte regler ur en lag. Nycklarna byts aldrig:
 * de sparas på utflyktsmålen.
 */
import type { ExcursionsContent } from "./content";

const t = (sv: string, en: string) => ({ sv, en });

export const DEFAULT_CONTENT: ExcursionsContent = {
  hazards: [
    { key: "vatten", label: t("Vatten nära (sjö, bäck, damm)", "Water nearby (lake, stream, pond)"), tip: t("En vuxen står alltid mellan barnen och vattnet. Bestäm en gräns som barnen inte går förbi.", "An adult always stands between the children and the water. Decide on a line the children do not cross.") },
    { key: "trafik", label: t("Väg eller trafik på vägen dit", "Road or traffic on the way there"), tip: t("Gå i led med en vuxen först och en sist. Västar på barnen.", "Walk in a line with one adult first and one last. Vests on the children.") },
    { key: "brant", label: t("Branter, stup eller stenar att klättra på", "Steep slopes, drops or rocks to climb on"), tip: t("Bestäm var barnen får klättra och hur högt.", "Decide where the children may climb and how high.") },
    { key: "giftigt", label: t("Giftiga växter, bär eller svamp", "Poisonous plants, berries or mushrooms"), tip: t("Påminn barnen om att inte smaka på något. Ta med numret till Giftinformation.", "Remind the children not to taste anything. Bring the number to the Poisons Information Centre.") },
    { key: "fastingar", label: t("Fästingar", "Ticks"), tip: t("Långbyxor i strumporna. Be vårdnadshavarna titta efter fästingar på kvällen.", "Long trousers tucked into the socks. Ask the guardians to look for ticks in the evening.") },
    { key: "djur", label: t("Djur, till exempel hundar eller betande djur", "Animals, such as dogs or grazing animals"), tip: t("Håll avstånd och gå inte in i hagar.", "Keep a distance and do not go into pastures.") },
    { key: "uppsikt", label: t("Svårt att ha uppsikt (tät skog, stort område)", "Hard to keep watch (dense forest, large area)"), tip: t("Bestäm gränser med barnen, till exempel att man alltid ska se en vuxen. Räkna barnen ofta.", "Agree on limits with the children, such as always being able to see an adult. Count the children often.") },
    { key: "langt", label: t("Långt till hjälp eller dålig täckning", "Far from help or poor coverage"), tip: t("Skriv ner vägbeskrivningen till platsen, så att ni kan förklara för 112.", "Write down the directions to the place, so that you can explain to 112.") },
    { key: "vader", label: t("Lite skydd mot sol, regn eller kyla", "Little shelter from sun, rain or cold"), tip: t("Ta med vindskydd eller presenning, och mer kläder än ni tror.", "Bring a windbreak or a tarpaulin, and more clothes than you think.") },
  ],
  checks: [
    { key: "forsta", label: t("Första hjälpen-väskan är med", "The first aid kit is with us") },
    { key: "mobil", label: t("En laddad mobil är med, och numret hem till oss", "A charged phone is with us, and the number back to us") },
    { key: "lista", label: t("Närvarolistan är med, på papper", "The attendance list is with us, on paper") },
    { key: "klader", label: t("Alla har kläder efter vädret", "Everyone is dressed for the weather") },
    { key: "mat", label: t("Vatten och mat är med", "Water and food are with us") },
    { key: "medicin", label: t("Akutmedicin och allergimedicin som barnen behöver är med", "The emergency and allergy medicine the children need is with us") },
    { key: "platsen", label: t("Vi har gått igenom vad som gäller där vi ska", "We have gone through what applies where we are going") },
    { key: "samling", label: t("Barnen vet var vi samlas, och vad de gör om de inte ser en vuxen", "The children know where we gather, and what to do if they cannot see an adult") },
  ],
};
