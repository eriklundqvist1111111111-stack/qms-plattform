# Platser och QR-koder

En del av grunden (`src/core/places.ts`, `place-store.ts`), eftersom flera moduler ska dela på samma
skylt: avvikelser nu, kontroller och loggar senare.

## Vad det är

En **plats** är ett ställe på enheten, t.ex. Verkstaden, Lagret eller Köket. Varje plats får en egen
**QR-kod**. Den som skannar koden behöver aldrig logga in.

- Den ansvariga sköter platserna under *Inställningar → Platser och QR-koder* (`/settings/places`):
  lägga till, byta namn, stänga av och sätta på. Kortet finns bara när någon påslagen modul har något
  att göra på en plats.
- **Skylten** (`/settings/places/<id>/sign`) skrivs ut och sätts upp: företagets namn, platsens namn,
  vad koden är till för, QR-koden och adressen i klartext.

## Koden

- Adressen i QR-koden är `/p/<kod>`. Koden är **tolv slumpade tecken** (utan l, o, 0 och 1) och går inte
  att gissa.
- **Koden byts aldrig.** Byter platsen namn fortsätter skylten fungera.
- **Adressen är densamma oavsett vilka moduler som är på.** Har platsen en sak att göra (t.ex. rapportera
  en avvikelse) kommer man direkt dit. Har den flera får man välja. Slås en modul till på senare behöver
  ingen skylt bytas.
- En plats som inte används längre **stängs av**, den tas inte bort. Då finns sidan inte, och inget tas
  emot. Det som kommit in ligger kvar, och koden fungerar igen om platsen sätts på.

## Så hakar en modul in

Modulen säger i sin `module.ts` vad den har på en plats:

```ts
place: { path: "/r", label: { sv: "Rapportera en avvikelse", … }, sign: { sv: "Har något hänt? Rapportera här.", … } }
```

Med kroken `placeAvailable` (docs/moduler.md) kan modulen dessutom säga om den har något på just den
platsen. Kontrollerna visas bara på platser som har en kontroll upplagd för QR, och utrustningen
(*Se om utrustningen får användas*, `/u/<kod>`, docs/utrustning.md) bara på platser där det står
utrustning. Loggarna (*Logga ett mätvärde*, `/m/<kod>`, docs/loggar.md) visas bara på platser som har en
mätpunkt. Leveranserna (*Ta emot en leverans*, `/d/<kod>`, docs/leveranser.md) visas på alla platser
tills den ansvariga väljer var leveranser tas emot. Kränkande behandling (*Ett barn har blivit kränkt*, `/t/<kod>`, docs/krankande-behandling.md) och
Utflykter (*Vi går på utflykt*, `/x/<kod>`, docs/utflykter.md) visas på alla platser när modulen är på.
Introduktionen (*Jag är ny här*, `/i/<kod>`, docs/kompetens.md) visas bara när den ansvariga har slagit på
introduktionen via QR-kod. Annars går den som skannar rakt till rapporten.

`path` är modulens sida utan inloggning (`/r/<kod>`), `label` knappen när flera moduler delar på
koden, och `sign` raden på skylten. Sidan ligger utanför inloggningen och ska själv kontrollera att
modulen är på för platsens företag (`placeByCode` och `isModuleOn`).

## Säkerhet

- **Enheten kommer från platsens kod, aldrig från det mobilen skickar.** `placeByCode` är det enda
  stället där en plats slås upp utan inloggning.
- En okänd kod, en kod med fel form och en avstängd plats ger alla samma svar: sidan finns inte.
- Sidorna utan inloggning indexeras inte av sökmotorer.

## Tester

`src/core/__tests__/places.test.ts`, `src/core/__tests__/reports.db.test.ts` och `e2e/reports.spec.ts`
(lägga till, byta namn, stänga av, skylten, och att koden följer modulen).
