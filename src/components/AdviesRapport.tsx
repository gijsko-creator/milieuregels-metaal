"use client";

import { useState } from "react";
import type { Advies, RegelAdvies } from "@/lib/advies";
import { adviesAlsTekst } from "@/lib/advies";
import type { Regelbank } from "@/regelbank/schema";
import { datumNL } from "@/lib/datum";

function RegelKaart({ a }: { a: RegelAdvies }) {
  const r = a.regel;
  const straks = r.status !== "geldend";
  const tag = r.soort === "Vergunning" ? "tag v" : straks ? "tag f" : "tag";
  return (
    <div className={`card${straks ? " fut" : ""}`}>
      <header>
        <h3>{r.titel}</h3>
        <span className={tag}>{straks ? r.status : r.soort}</span>
      </header>
      <p>{a.waarom}</p>
      <ul>{a.stappen.map((s) => <li key={s}>{s}</li>)}</ul>
      <div className="meta">
        {r.verwacht && <span><b>Wanneer:</b> {r.verwacht}</span>}
        <span><b>Herkomst:</b> {r.herkomst}</span>
        <span><b>Loket:</b> {r.loket}</span>
        <span><a href={r.bron.url} target="_blank" rel="noreferrer">{r.bron.label}</a></span>
      </div>
    </div>
  );
}

/** Blok 3: de adviespagina. Zet de regels die gelden om in stappen. */
export function AdviesRapport({ advies: a, bank }: { advies: Advies; bank: Regelbank }) {
  const [kopie, setKopie] = useState("Kopieer advies");
  const kopieer = () =>
    navigator.clipboard.writeText(adviesAlsTekst(a, datumNL(bank.gecontroleerdOp))).then(
      () => setKopie("Gekopieerd"),
      () => setKopie("Kopiëren lukt hier niet"),
    );

  return (
    <div id="advies" aria-live="polite">
      <div className="verdict">
        <div>
          <div className="big">{a.oordeel}</div>
          <p>{a.toelichting}</p>
        </div>
        <div className="tally">
          <div>{a.nu.length}<small>regels gelden</small></div>
          <div className="fut">{a.straks.length}<small>komen eraan</small></div>
        </div>
      </div>

      <div className="sec">
        <h2>Wat moet u doen</h2>
        {a.todo.length ? (
          <ol className="steps">{a.todo.map((t) => <li key={t}>{t}</li>)}</ol>
        ) : (
          <p className="empty">Nog niets: kies eerst uw activiteiten.</p>
        )}
      </div>

      <div className="sec">
        <h2>Regels die nu gelden</h2>
        <p className="hint">Per regel: waarom die geldt, wat u moet doen en de bron.</p>
        {a.nu.length ? a.nu.map((r) => <RegelKaart key={r.regel.id} a={r} />) : <p className="empty">Geen regels voor dit profiel.</p>}
      </div>

      <div className="sec">
        <h2>Komt eraan</h2>
        <p className="hint">EU- en rijksregels die nog niet gelden, zodat u op tijd kunt anticiperen.</p>
        {a.straks.length ? a.straks.map((r) => <RegelKaart key={r.regel.id} a={r} />) : <p className="empty">Voor dit profiel zijn geen komende regels bekend.</p>}
      </div>

      <div className="sec">
        <div className="btns"><button type="button" onClick={kopieer}>{kopie}</button></div>
      </div>

      <details>
        <summary>Bekijk de regelbank ({bank.regels.length} regels)</summary>
        <p className="hint">
          Elke regel is een gegeven met een voorwaarde, een plicht, een bron en een status. Gecontroleerd op {datumNL(bank.gecontroleerdOp)}.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr><th>Regel</th><th>Soort</th><th>Status</th><th>Bron</th><th>Gecontroleerd</th><th>Geldt voor u</th></tr>
            </thead>
            <tbody>
              {bank.regels.map((r) => (
                <tr key={r.id}>
                  <td>{r.titel}</td>
                  <td className="n">{r.soort}</td>
                  <td className="n">{r.status}</td>
                  <td>{r.bron.label}</td>
                  <td className="n">{datumNL(r.gecontroleerdOp)}</td>
                  <td className="n">{a.geldtVoor.has(r.id) ? "ja" : "nee"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
