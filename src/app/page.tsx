import { RegelCheck } from "@/components/RegelCheck";
import { AgentChat } from "@/components/AgentChat";
import { regelbank } from "@/regelbank";
import { datumNL } from "@/lib/datum";

export default function Home() {
  // Bronnenlijst komt uit de regelbank zelf, zodat die nooit uit de pas loopt.
  const bronnen = [...new Map(regelbank.regels.map((r) => [r.bron.url, r.bron])).values()];

  return (
    <>
      <header className="band top">
        <div className="wrap">
          <div>
            <h1>Welke milieuregels gelden voor mijn metaalbedrijf?</h1>
            <p>Vink aan wat uw werkplaats doet. U ziet direct of u een vergunning of melding nodig hebt, welke regels gelden en welke EU-regels eraan komen.</p>
          </div>
          <div className="flow" aria-label="Opbouw: vragenlijst, regelbank, advies">
            <span><b>1</b> Vragenlijst</span><i>→</i><span><b>2</b> Regelbank</span><i>→</i><span><b>3</b> Advies</span>
          </div>
        </div>
      </header>
      <div className="warn band">
        <div className="wrap">
          <b>Geen juridisch advies.</b> Regels gecontroleerd op {datumNL(regelbank.gecontroleerdOp)} aan de hand van IPLO en het Bal. Lokale regels (omgevingsplan, waterschap) staan er niet in. Check altijd de{" "}
          <a href="https://omgevingswet.overheid.nl/checken">Vergunningcheck van het Omgevingsloket</a>.
        </div>
      </div>
      <RegelCheck />
      <AgentChat />
      <footer className="band">
        <div className="wrap">
          <h3>Bronnen</h3>
          <ul>{bronnen.map((b) => <li key={b.url}><a href={b.url}>{b.label}</a></li>)}</ul>
        </div>
      </footer>
    </>
  );
}
