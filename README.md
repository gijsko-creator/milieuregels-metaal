# Milieuregels metaal

**Live:** https://milieuregels-metaal.vercel.app

**Welke milieuregels gelden voor mijn metaalbedrijf?** Een ondernemer vinkt aan wat de werkplaats doet en ziet direct of er een vergunning of melding nodig is, welke regels uit het Besluit activiteiten leefomgeving (Bal) gelden, wat er concreet moet gebeuren, en welke EU-regels eraan komen.

> Geen juridisch advies. Lokale regels (omgevingsplan, waterschap) staan er niet in; de app verwijst daarvoor naar de Vergunningcheck van het Omgevingsloket.

## Architectuur

```
Vragenlijst ──► Bedrijfsprofiel ──► Regelbank ──► Advies
(src/components/   (src/lib/          (src/regelbank/   (src/lib/advies.ts +
 Vragenlijst.tsx)   profiel.ts)        regelbank.json)   AdviesRapport.tsx)
```

- **Regels zijn data, geen code.** Elke regel in `src/regelbank/regelbank.json` heeft een voorwaarde, een plicht (stappen), een bron, een controledatum en een status (`geldend`, `aangekondigd`, `in behandeling`). Een deskundige kan regels lezen en controleren zonder te programmeren.
- **Eén richting.** Vragenlijst en adviespagina weten niets van de wet; alleen de regelbank.
- **Komende regels** staan in dezelfde regelbank met een andere status en verschijnen onder "Komt eraan".
- **Schema-controle.** `src/regelbank/schema.ts` (zod) controleert de JSON bij het laden. Een tikfout in de regelbank laat de build falen in plaats van stil verkeerd advies te geven.

### Zo ziet een voorwaarde eruit

```json
{ "alle": [ { "feit": "a_galv" }, { "feit": "g_vol", "groterDan": 30 } ] }
```

Bouwstenen: `{ "feit": "x" }` (ja beantwoord), `is`, `eenVanWaarden`, `groterDan`, `minstens`, en combineren met `alle`, `eenVan` en `niet`. In teksten vul je profielwaarden in met `{veld}`, bijvoorbeeld `{las_kg}`.

## Een regel toevoegen

1. Voeg de regel toe aan `src/regelbank/regelbank.json`.
2. Voeg in `src/regelbank/regels.test.ts` minstens één profiel toe waarbij de regel geldt en één waarbij hij net niet geldt.
3. `npm test`. Zonder stap 2 faalt de test "elke regel heeft testgevallen".

## Lokaal draaien

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # tests per regel
npm run lint
npm run build
```

Gebouwd met Next.js, TypeScript, zod en Vitest. Elke push draait de tests via GitHub Actions.
