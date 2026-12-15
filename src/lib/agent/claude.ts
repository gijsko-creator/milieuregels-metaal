import Anthropic from "@anthropic-ai/sdk";
import type { Profiel } from "@/lib/profiel";
import { profielAlsTekst } from "./profielTekst";
import { SYSTEEMPROMPT } from "./systeemprompt";

/**
 * Eén plek waar we met Claude praten.
 *
 * - De client leest de sleutel zelf uit de environment variable ANTHROPIC_API_KEY.
 *   Die staat in Vercel (Settings → Environment Variables), nooit in de code.
 * - Dit bestand wordt alleen op de server gebruikt (door src/app/api/agent/route.ts).
 *   De browser ziet de sleutel dus nooit.
 */

/** Welk Claude-model. Eén regel om te wisselen, bijvoorbeeld naar "claude-haiku-5-5". */
export const MODEL = "claude-opus-5-5";

/**
 * Stap 4: de sites waarop de agent mag zoeken. Alleen officiële bronnen,
 * zodat het antwoord niet op een blog of oud forumbericht rust.
 * Een domein dekt ook zijn subdomeinen. Daarom staat "overheid.nl" er niet in (dat dekt álle
 * overheidssites), maar alleen de twee subdomeinen die we nodig hebben.
 */
export const ZOEK_SITES = [
  "iplo.nl", // Informatiepunt Leefomgeving: uitleg bij de Omgevingswet en het Bal
  "wetten.overheid.nl", // de officiële wetteksten, zoals het Bal
  "omgevingswet.overheid.nl", // het Omgevingsloket en de Vergunningcheck
  "officielebekendmakingen.nl", // Staatsblad en Staatscourant: nieuwe en gewijzigde regels
  "eur-lex.europa.eu", // EU-wetgeving
  "rvo.nl", // RVO: o.a. energiebesparingsplicht
  "emissieautoriteit.nl", // NEa: o.a. CBAM
];

/** Hoe vaak we doorgaan na een "pauze" van de API voordat we opgeven. */
const MAX_HERVATTINGEN = 3;

let client: Anthropic | undefined;

/** Maakt de client pas aan bij de eerste vraag, zodat `npm run build` ook zonder sleutel werkt. */
function getClient(): Anthropic {
  client ??= new Anthropic();
  return client;
}

export type Bron = { url: string; titel: string };

export type AgentAntwoord =
  | { ok: true; antwoord: string; bronnen: Bron[]; model: string }
  | { ok: false; fout: string };

/**
 * Stap 4: haalt de bronnen uit het antwoord.
 * Gebruikt Claude informatie van een webpagina, dan hangt hij aan die tekst een
 * "citatie" met de URL en titel. Wij verzamelen die, zonder dubbele.
 */
export function bronnenUit(content: Anthropic.Beta.BetaContentBlock[]): Bron[] {
  const bronnen = new Map<string, Bron>();
  for (const blok of content) {
    if (blok.type !== "text") continue;
    for (const citatie of blok.citations ?? []) {
      if (citatie.type === "web_search_result_location" && !bronnen.has(citatie.url)) {
        bronnen.set(citatie.url, { url: citatie.url, titel: citatie.title ?? citatie.url });
      }
    }
  }
  return [...bronnen.values()];
}

/**
 * Stuurt één vraag naar Claude, samen met het bedrijfsprofiel, en geeft het antwoord met bronnen terug.
 */
export async function vraagClaude(vraag: string, profiel: Profiel): Promise<AgentAntwoord> {
  // Het bericht van de gebruiker bestaat uit twee delen: eerst het profiel (context), dan de vraag.
  // De XML-achtige tags laten het model zien waar het profiel ophoudt en de vraag begint.
  const bericht = `<bedrijfsprofiel>\n${profielAlsTekst(profiel)}\n</bedrijfsprofiel>\n\n<vraag>\n${vraag}\n</vraag>`;

  // Het gesprek tot nu toe. Bij een "pauze" voegen we het halve antwoord hieraan toe (zie onder).
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: bericht }];
  // Web search draait bij Anthropic in een "container". Na een pauze moeten we dezelfde weer meegeven.
  let container: string | undefined;
  // Alle blokken van alle delen van het antwoord (bij een pauze komt het antwoord in stukken).
  const alleBlokken: Anthropic.Beta.BetaContentBlock[] = [];

  for (let hervatting = 0; ; hervatting++) {
    const response = await getClient().beta.messages.create({
      model: MODEL,
      // Bovengrens voor de lengte van het antwoord inclusief nadenken (in tokens, ongeveer 0,75 woord per token).
      max_tokens: 8000,
      // Hoe diep het model nadenkt: low | medium | high. "medium" is een goede start voor uitleg.
      output_config: { effort: "medium" },
      // Weigert het model een vraag uit veiligheidsoverwegingen, dan probeert de API
      // het automatisch met een ander model. Zo krijgt de gebruiker minder snel "geen antwoord".
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      // De systeemprompt: wie is de agent, voor wie werkt hij, wat is goed werk (zie systeemprompt.ts).
      system: SYSTEEMPROMPT,
      // Stap 4: de server tool. Anthropic voert de zoekopdracht uit; wij schrijven geen zoekcode.
      tools: [
        {
          type: "web_search_20260318",
          name: "web_search",
          max_uses: 3, // hooguit 3 zoekopdrachten per vraag (elke zoekopdracht kost geld)
          allowed_domains: ZOEK_SITES, // alleen officiële sites
          user_location: { type: "approximate", country: "NL" },
        },
      ],
      container,
      messages,
    });
    container = response.container?.id ?? container;
    alleBlokken.push(...response.content);

    // "pause_turn": de API is halverwege gestopt (bijvoorbeeld omdat het zoeken lang duurde).
    // We sturen het halve antwoord ongewijzigd terug; Claude gaat dan verder waar hij was.
    if (response.stop_reason === "pause_turn") {
      if (hervatting >= MAX_HERVATTINGEN) {
        return { ok: false, fout: "Het zoeken duurde te lang. Probeer een kortere of specifiekere vraag." };
      }
      messages.push({ role: "assistant", content: response.content });
      continue;
    }

    // Controleer eerst waarom het model stopte, pas daarna lezen we de inhoud.
    if (response.stop_reason === "refusal") {
      return { ok: false, fout: "Deze vraag kan de assistent niet beantwoorden." };
    }

    // Het antwoord is een lijst blokken: tekst, denkstappen, zoekopdrachten en zoekresultaten.
    // We plakken alleen de tekstblokken aan elkaar.
    const antwoord = alleBlokken
      .flatMap((blok) => (blok.type === "text" ? [blok.text] : []))
      .join("")
      .trim();

    return { ok: true, antwoord, bronnen: bronnenUit(alleBlokken), model: response.model };
  }
}
