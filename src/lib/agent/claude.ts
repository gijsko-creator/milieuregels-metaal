import Anthropic from "@anthropic-ai/sdk";
import type { Profiel } from "@/lib/profiel";
import { profielAlsTekst } from "./profielTekst";
import { SYSTEEMPROMPT } from "./systeemprompt";

/**
 * Stap 2: één plek waar we met Claude praten.
 *
 * - De client leest de sleutel zelf uit de environment variable ANTHROPIC_API_KEY.
 *   Die staat in Vercel (Settings → Environment Variables), nooit in de code.
 * - Dit bestand wordt alleen op de server gebruikt (door src/app/api/agent/route.ts).
 *   De browser ziet de sleutel dus nooit.
 */

/** Welk Claude-model. Eén regel om te wisselen, bijvoorbeeld naar "claude-haiku-5-5". */
export const MODEL = "claude-opus-5-5";

let client: Anthropic | undefined;

/** Maakt de client pas aan bij de eerste vraag, zodat `npm run build` ook zonder sleutel werkt. */
function getClient(): Anthropic {
  client ??= new Anthropic();
  return client;
}

export type AgentAntwoord =
  | { ok: true; antwoord: string; model: string }
  | { ok: false; fout: string };

/**
 * Stuurt één vraag naar Claude, samen met het bedrijfsprofiel, en geeft de tekst van het antwoord terug.
 */
export async function vraagClaude(vraag: string, profiel: Profiel): Promise<AgentAntwoord> {
  // Het bericht van de gebruiker bestaat uit twee delen: eerst het profiel (context), dan de vraag.
  // De XML-achtige tags laten het model zien waar het profiel ophoudt en de vraag begint.
  const bericht = `<bedrijfsprofiel>\n${profielAlsTekst(profiel)}\n</bedrijfsprofiel>\n\n<vraag>\n${vraag}\n</vraag>`;

  const response = await getClient().beta.messages.create({
    model: MODEL,
    // Bovengrens voor de lengte van het antwoord (in tokens, ongeveer 0,75 woord per token).
    max_tokens: 4000,
    // Hoe diep het model nadenkt: low | medium | high. "medium" is een goede start voor uitleg.
    output_config: { effort: "medium" },
    // Weigert het model een vraag uit veiligheidsoverwegingen, dan probeert de API
    // het automatisch met een ander model. Zo krijgt de gebruiker minder snel "geen antwoord".
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    // De systeemprompt: wie is de agent, voor wie werkt hij, wat is goed werk (zie systeemprompt.ts).
    system: SYSTEEMPROMPT,
    messages: [{ role: "user", content: bericht }],
  });

  // Controleer eerst waarom het model stopte, pas daarna lezen we de inhoud.
  if (response.stop_reason === "refusal") {
    return { ok: false, fout: "Deze vraag kan de assistent niet beantwoorden." };
  }

  // Het antwoord is een lijst blokken (tekst, denkstappen, later ook tool-aanroepen).
  // We plakken alleen de tekstblokken aan elkaar.
  const antwoord = response.content
    .flatMap((blok) => (blok.type === "text" ? [blok.text] : []))
    .join("\n")
    .trim();

  return { ok: true, antwoord, model: response.model };
}
