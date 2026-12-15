import Anthropic from "@anthropic-ai/sdk";
import type { Profiel } from "@/lib/profiel";
import { profielAlsTekst } from "./profielTekst";
import { REGELBANK_TOOL, zoekInRegelbank } from "./regelbankTool";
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
  "ondernemersplein.overheid.nl", // Ondernemersplein (KVK en overheid): uitleg voor ondernemers
  "eerstekamer.nl", // wetsvoorstellen die nog in behandeling zijn
  "eur-lex.europa.eu", // EU-wetgeving
  "echa.europa.eu", // Europees Chemicaliënagentschap: REACH-beperkingen zoals chroom(VI) en PFAS
  "transition-pathways.europa.eu", // Europese Commissie: nieuws over komende chemicaliënregels
  "rvo.nl", // RVO: o.a. energiebesparingsplicht
  "emissieautoriteit.nl", // NEa: o.a. CBAM
];

/** Hoeveel rondes de agent-lus maximaal mag maken voordat we stoppen (vangnet tegen eindeloos doorgaan). */
const MAX_RONDES = 8;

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
 * Stap 4 en 5: haalt de bronnen uit het antwoord.
 * Gebruikt Claude informatie van een webpagina, dan hangt hij aan die tekst een
 * "citatie" met de URL en titel. Wij verzamelen die, zonder dubbele.
 */
export function bronnenUit(content: Anthropic.Beta.BetaContentBlock[]): Bron[] {
  const bronnen = new Map<string, Bron>();
  for (const blok of content) {
    // Stap 5: pagina's die de agent met web_fetch heeft geopend, tellen ook als bron.
    if (blok.type === "web_fetch_tool_result" && blok.content.type === "web_fetch_result" && !bronnen.has(blok.content.url)) {
      bronnen.set(blok.content.url, { url: blok.content.url, titel: blok.content.content.title ?? blok.content.url });
      continue;
    }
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
 *
 * Stap 5: dit is nu een echte agent-lus.
 *
 *   ┌─► Claude vragen ──► klaar ("end_turn")? ──► antwoord teruggeven
 *   │         │
 *   │         ├─► wil een client tool ("tool_use")? ──► wij voeren hem uit, resultaat terug ─┐
 *   │         └─► pauze bij een server tool ("pause_turn")? ──► halve antwoord terug ────────┤
 *   └────────────────────────────────────────────────────────────────────────────────────────┘
 */
export async function vraagClaude(vraag: string, profiel: Profiel): Promise<AgentAntwoord> {
  // Het bericht van de gebruiker bestaat uit twee delen: eerst het profiel (context), dan de vraag.
  // De XML-achtige tags laten het model zien waar het profiel ophoudt en de vraag begint.
  const bericht = `<bedrijfsprofiel>\n${profielAlsTekst(profiel)}\n</bedrijfsprofiel>\n\n<vraag>\n${vraag}\n</vraag>`;

  // Het gesprek tot nu toe. Elke ronde van de lus komt er iets bij.
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: bericht }];
  // Web search en web fetch draaien bij Anthropic in een "container". Die geven we steeds weer mee.
  let container: string | undefined;
  // Alle blokken van alle rondes, om aan het eind de tekst en de bronnen uit te halen.
  const alleBlokken: Anthropic.Beta.BetaContentBlock[] = [];

  for (let ronde = 1; ; ronde++) {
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
      tools: [
        // Stap 5: client tool. Wij voeren hem uit (zie regelbankTool.ts).
        REGELBANK_TOOL,
        // Stap 4: server tool. Anthropic zoekt op internet, alleen op officiële sites.
        {
          type: "web_search_20260318",
          name: "web_search",
          max_uses: 3, // hooguit 3 zoekopdrachten per vraag (elke zoekopdracht kost geld)
          allowed_domains: ZOEK_SITES,
          user_location: { type: "approximate", country: "NL" },
        },
        // Stap 5: server tool. Opent een pagina waarvan Claude het adres al kent,
        // bijvoorbeeld de bron-URL uit de regelbank. Goedkoper en preciezer dan zoeken.
        {
          type: "web_fetch_20260318",
          name: "web_fetch",
          max_uses: 2,
          allowed_domains: ZOEK_SITES,
          citations: { enabled: true },
          max_content_tokens: 20000, // lange wetteksten afkappen, zodat één pagina niet te veel kost
        },
      ],
      container,
      messages,
    });
    container = response.container?.id ?? container;
    alleBlokken.push(...response.content);

    // Het antwoord van Claude hoort altijd in het gesprek, ook als hij nog niet klaar is.
    messages.push({ role: "assistant", content: response.content });

    if (response.stop_reason === "refusal") {
      return { ok: false, fout: "Deze vraag kan de assistent niet beantwoorden." };
    }
    if (ronde >= MAX_RONDES && (response.stop_reason === "tool_use" || response.stop_reason === "pause_turn")) {
      return { ok: false, fout: "De assistent had te veel stappen nodig. Probeer een kortere of specifiekere vraag." };
    }

    // "tool_use": Claude wil een client tool gebruiken. Wij voeren hem uit en sturen het resultaat terug.
    if (response.stop_reason === "tool_use") {
      const resultaten: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      for (const blok of response.content) {
        if (blok.type !== "tool_use") continue;
        if (blok.name === REGELBANK_TOOL.name) {
          resultaten.push({ type: "tool_result", tool_use_id: blok.id, content: zoekInRegelbank(blok.input, profiel) });
        } else {
          resultaten.push({ type: "tool_result", tool_use_id: blok.id, content: `Onbekende tool: ${blok.name}`, is_error: true });
        }
      }
      // Alle resultaten samen in één bericht van de "gebruiker" (zo werkt de API).
      messages.push({ role: "user", content: resultaten });
      continue;
    }

    // "pause_turn": de API is halverwege een server tool gestopt. Het halve antwoord staat al in
    // het gesprek (zie boven); door opnieuw te vragen gaat Claude verder waar hij was.
    if (response.stop_reason === "pause_turn") continue;

    // Klaar. We plakken alleen de tekstblokken aan elkaar.
    const antwoord = alleBlokken
      .flatMap((blok) => (blok.type === "text" ? [blok.text] : []))
      .join("")
      .trim();

    return { ok: true, antwoord, bronnen: bronnenUit(alleBlokken), model: response.model };
  }
}
