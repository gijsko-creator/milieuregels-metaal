"use client";

import { useEffect, useMemo, useState } from "react";
import { LEEG_PROFIEL, VOORBEELD_PROFIEL, naarProfiel, type Profiel } from "@/lib/profiel";
import { maakAdvies } from "@/lib/advies";
import { regelbank } from "@/regelbank";
import { Vragenlijst } from "./Vragenlijst";
import { AdviesRapport } from "./AdviesRapport";
import { AgentChat } from "./AgentChat";

const OPSLAG = "mr-metaal";

/** Verbindt de drie blokken: vragenlijst -> bedrijfsprofiel -> regelbank -> advies. */
export function RegelCheck() {
  const [profiel, setProfiel] = useState<Profiel>(VOORBEELD_PROFIEL);
  const [geladen, setGeladen] = useState(false);

  // Bewaard profiel pas na het laden in de browser ophalen (localStorage bestaat niet op de server).
  useEffect(() => {
    try {
      const bewaard = localStorage.getItem(OPSLAG);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- eenmalig herstellen na hydratie
      if (bewaard) setProfiel(naarProfiel(JSON.parse(bewaard)));
    } catch {}
    setGeladen(true);
  }, []);

  useEffect(() => {
    if (geladen) try { localStorage.setItem(OPSLAG, JSON.stringify(profiel)); } catch {}
  }, [profiel, geladen]);

  const advies = useMemo(() => maakAdvies(profiel, regelbank), [profiel]);
  const wijzig = (deel: Partial<Profiel>) => setProfiel((p) => ({ ...p, ...deel }));
  const kort = advies.oordeel.startsWith("Vergunning") ? "Vergunning" : advies.oordeel.startsWith("Melding") ? "Melding" : "Geen plicht";

  return (
    <>
      <main className="band">
        <div className="wrap">
          <Vragenlijst
            profiel={profiel}
            wijzig={wijzig}
            voorbeeld={() => setProfiel(VOORBEELD_PROFIEL)}
            wis={() => setProfiel(LEEG_PROFIEL)}
          />
          <div id="rapport"><AdviesRapport advies={advies} bank={regelbank} /></div>
        </div>
      </main>
      <AgentChat profiel={profiel} />
      <div className="bar">
        <span>{kort} · {advies.nu.length} gelden · {advies.straks.length} komen</span>
        <a href="#advies">Bekijk advies</a>
      </div>
    </>
  );
}
