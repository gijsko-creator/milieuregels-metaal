import type Anthropic from "@anthropic-ai/sdk";
import { vulIn } from "@/lib/advies";
import type { Profiel } from "@/lib/profiel";
import { gebruikteFeiten, klopt } from "@/lib/voorwaarde";
import { GETAL, JA_NEE } from "./profielTekst";
import { regelbank } from "@/regelbank";

/**
 * Stap 5: de regelbank als client tool.
 *
 * Een client tool bestaat uit twee delen:
 * 1. De BESCHRIJVING (hieronder): naam, uitleg en welke invoer hij verwacht. Die sturen we
 *    mee naar Claude. Aan de hand van de uitleg beslist Claude zelf wanneer hij de tool gebruikt.
 * 2. De UITVOERING (zoekInRegelbank): gewone TypeScript-code die op onze server draait.
 *    Claude roept de functie niet zelf aan; hij vraagt erom, en wij voeren hem uit.
 */
export const REGELBANK_TOOL: Anthropic.Beta.BetaTool = {
  name: "zoek_regelbank",
  description:
    "Zoekt in de gecontroleerde regelbank van deze website: de milieuregels voor metaalbedrijven (Bal §3.4.4 en hoofdstuk 4, plus EU-regels die gelden of eraan komen). " +
    "Geeft per regel: titel, soort plicht, status, of de regel volgens het ingevulde profiel voor dit bedrijf geldt, waarom, de stappen, de bron-URL en de datum waarop de regel is gecontroleerd. " +
    "Gebruik deze tool eerst bij elke vraag over regels of plichten: de regelbank is door een mens gecontroleerd en gaat voor op je eigen kennis. " +
    "Laat zoekterm leeg om alle regels te krijgen die voor dit bedrijf gelden.",
  input_schema: {
    type: "object",
    properties: {
      zoekterm: {
        type: "string",
        description: 'Eén of enkele woorden, bijvoorbeeld "lassen", "afvalwater" of "CBAM". Leeg = alle regels die voor dit bedrijf gelden.',
      },
    },
    required: ["zoekterm"],
    additionalProperties: false,
  },
  // strict: Claude moet zich precies aan het schema hierboven houden.
  strict: true,
};

const MAX_RESULTATEN = 8;

type Gevonden = {
  id: string;
  titel: string;
  soort: string;
  status: string;
  verwacht?: string;
  geldtVoorDitBedrijf: boolean;
  waarom: string;
  stappen: string[];
  loket: string;
  bron: { label: string; url: string };
  gecontroleerdOp: string;
};

/** De uitvoering van de tool: zoekt regels en geeft ze terug als JSON-tekst voor Claude. */
export function zoekInRegelbank(invoer: unknown, profiel: Profiel): string {
  const zoekterm = String((invoer as { zoekterm?: unknown })?.zoekterm ?? "").toLowerCase().trim();
  const woorden = zoekterm.split(/\s+/).filter(Boolean);

  const resultaten: Gevonden[] = [];
  for (const r of regelbank.regels) {
    const geldt = klopt(r.voorwaarde, profiel);
    const tekst = (t: string) => vulIn(t, profiel, regelbank.labels);

    // Zonder zoekterm: alleen de regels die voor dit bedrijf gelden.
    // Met zoekterm: alle regels waarin álle zoekwoorden voorkomen (ook als ze niet gelden).
    if (woorden.length === 0 && !geldt) continue;
    if (woorden.length > 0) {
      // We zoeken in de teksten van de regel, de bron, én in de vragen uit de vragenlijst waar de
      // regel van afhangt. Zo vindt "lassen" ook de regel "Lasrook afzuigen", want die hangt af van het vinkje "Lassen".
      const vragen = gebruikteFeiten(r.voorwaarde).map((f) => (JA_NEE as Record<string, string>)[f] ?? (GETAL as Record<string, string>)[f] ?? "");
      const hooiberg = [r.id, r.titel, r.soort, r.herkomst, r.bron.label, r.bron.url, ...vragen, ...r.waarom.map((w) => w.tekst), ...r.stappen.map((s) => s.tekst)]
        .join(" ")
        .toLowerCase();
      if (!woorden.every((w) => hooiberg.includes(w))) continue;
    }

    const waarom = r.waarom.find((w) => !w.als || klopt(w.als, profiel)) ?? r.waarom[r.waarom.length - 1];
    resultaten.push({
      id: r.id,
      titel: r.titel,
      soort: r.soort,
      status: r.status,
      ...(r.verwacht ? { verwacht: r.verwacht } : {}),
      geldtVoorDitBedrijf: geldt,
      waarom: tekst(waarom.tekst),
      stappen: r.stappen.filter((s) => !s.als || klopt(s.als, profiel)).map((s) => tekst(s.tekst)),
      loket: r.loket,
      bron: r.bron,
      gecontroleerdOp: r.gecontroleerdOp,
    });
  }

  if (resultaten.length === 0) {
    return JSON.stringify({
      gevonden: 0,
      melding: `Niets gevonden voor "${zoekterm}". Probeer een ander woord, of zoek op de officiële sites.`,
    });
  }
  return JSON.stringify({
    gevonden: resultaten.length,
    regels: resultaten.slice(0, MAX_RESULTATEN),
    ...(resultaten.length > MAX_RESULTATEN ? { melding: `Alleen de eerste ${MAX_RESULTATEN} getoond; zoek specifieker.` } : {}),
  });
}
