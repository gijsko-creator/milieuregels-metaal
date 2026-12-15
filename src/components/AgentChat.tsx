"use client";

import { useState } from "react";
import type { Profiel } from "@/lib/profiel";

type Bron = { url: string; titel: string };
type Bericht = { van: "jij" | "assistent" | "fout"; tekst: string; bronnen?: Bron[] };

/**
 * Stap 2: een simpel vraagvenster voor de AI-assistent.
 * Dit draait in de browser en praat alleen met onze eigen route /api/agent,
 * nooit rechtstreeks met Claude. Zo blijft de API-sleutel op de server.
 *
 * Stap 3: het ingevulde profiel gaat bij elke vraag mee, zodat het antwoord over dít bedrijf gaat.
 * Stap 4: onder het antwoord staan de webpagina's waar de assistent zijn informatie vandaan haalde.
 */
export function AgentChat({ profiel }: { profiel: Profiel }) {
  const [vraag, setVraag] = useState("");
  const [berichten, setBerichten] = useState<Bericht[]>([]);
  const [bezig, setBezig] = useState(false);

  async function verstuur(e: React.FormEvent) {
    e.preventDefault();
    const tekst = vraag.trim();
    if (!tekst || bezig) return;
    setBerichten((b) => [...b, { van: "jij", tekst }]);
    setVraag("");
    setBezig(true);
    try {
      // De API-koppeling vanuit de browser: een POST-verzoek met JSON.
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vraag: tekst, profiel }),
      });
      const data = await res.json();
      setBerichten((b) => [...b, data.ok ? { van: "assistent", tekst: data.antwoord, bronnen: data.bronnen } : { van: "fout", tekst: data.fout }]);
    } catch {
      setBerichten((b) => [...b, { van: "fout", tekst: "Geen verbinding met de assistent." }]);
    } finally {
      setBezig(false);
    }
  }

  return (
    <section className="band agent" aria-labelledby="agent-kop">
      <div className="wrap">
        <h2 id="agent-kop">Vraag het de AI-assistent <span className="tag">proef</span></h2>
        <p className="hint">
          Stel een vraag over milieuregels voor uw metaalbedrijf. De assistent kent wat u hierboven hebt ingevuld. <b>Geen juridisch advies:</b> de assistent kan fouten maken.
          Controleer belangrijke punten altijd bij de bron of het Omgevingsloket.
        </p>
        <div className="chat" aria-live="polite">
          {berichten.map((m, i) => (
            <div key={i} className={`msg ${m.van}`}>
              <small>{m.van === "jij" ? "U" : m.van === "fout" ? "Melding" : "Assistent"}</small>
              <p>{m.tekst}</p>
              {m.bronnen && m.bronnen.length > 0 && (
                <div className="bronnen">
                  <small>Bronnen</small>
                  <ul>{m.bronnen.map((b) => <li key={b.url}><a href={b.url} target="_blank" rel="noreferrer">{b.titel}</a></li>)}</ul>
                </div>
              )}
            </div>
          ))}
          {bezig && <p className="hint">De assistent zoekt en denkt na… (dit kan een halve minuut duren)</p>}
        </div>
        <form onSubmit={verstuur} className="ask">
          <label htmlFor="agent-vraag" className="sr">Uw vraag</label>
          <textarea
            id="agent-vraag"
            value={vraag}
            onChange={(e) => setVraag(e.target.value)}
            placeholder="Bijv.: Moet ik een melding doen als ik ga lassen?"
            rows={3}
            maxLength={2000}
          />
          <button className="main" disabled={bezig || vraag.trim().length < 3}>Vraag</button>
        </form>
      </div>
    </section>
  );
}
