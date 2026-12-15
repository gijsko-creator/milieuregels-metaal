import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { vraagClaude } from "@/lib/agent/claude";
import { naarProfiel } from "@/lib/profiel";

/**
 * POST /api/agent
 *
 * De "API-koppeling": de browser stuurt hier een vraag naartoe, deze route
 * (draait op de server van Vercel) stuurt hem met de geheime sleutel door naar Claude
 * en geeft het antwoord terug.
 *
 * Browser ──{ vraag, profiel }──► /api/agent ──sleutel + vraag──► Claude
 * Browser ◄─{ antwoord }─ /api/agent ◄──── antwoord ───── Claude
 */

// Een antwoord van Claude kan even duren, zeker als hij eerst op internet zoekt (stap 4).
// Geef de functie op Vercel maximaal 120 seconden.
export const maxDuration = 120;

// Controleer wat de browser stuurt. Iedereen op internet kan deze URL aanroepen,
// dus we vertrouwen de invoer niet zomaar.
const Invoer = z.object({
  vraag: z.string().trim().min(3, "Stel een vraag van minstens 3 tekens.").max(2000, "Maximaal 2000 tekens."),
  // Het profiel komt uit de browser. naarProfiel() maakt er altijd een geldig profiel van:
  // onbekende velden vallen weg, rare waarden worden "nee" of 0. Zo kan niemand via het
  // profiel extra tekst naar Claude smokkelen.
  profiel: z.unknown().transform(naarProfiel),
});

export async function POST(request: Request) {
  // 1. Staat de sleutel er? Zo niet, dan een duidelijke melding in plaats van een crash.
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json(
      { ok: false, fout: "De assistent is nog niet ingesteld (ANTHROPIC_API_KEY ontbreekt op de server)." },
      { status: 503 },
    );
  }

  // 2. Lees en controleer de invoer.
  const invoer = Invoer.safeParse(await request.json().catch(() => null));
  if (!invoer.success) {
    return Response.json({ ok: false, fout: invoer.error.issues[0]?.message ?? "Ongeldige vraag." }, { status: 400 });
  }

  // 3. Vraag het aan Claude, en vang de bekende fouten netjes af.
  try {
    const resultaat = await vraagClaude(invoer.data.vraag, invoer.data.profiel);
    return Response.json(resultaat, { status: resultaat.ok ? 200 : 422 });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      console.error("Claude API: sleutel ongeldig of verlopen");
      return Response.json({ ok: false, fout: "De API-sleutel werkt niet (ongeldig of verlopen)." }, { status: 503 });
    }
    if (error instanceof Anthropic.RateLimitError) {
      return Response.json({ ok: false, fout: "Even te druk. Probeer het over een minuut opnieuw." }, { status: 429 });
    }
    if (error instanceof Anthropic.APIError) {
      console.error(`Claude API-fout ${error.status}:`, error.message);
      return Response.json({ ok: false, fout: "De assistent gaf een fout. Probeer het later opnieuw." }, { status: 502 });
    }
    throw error;
  }
}
