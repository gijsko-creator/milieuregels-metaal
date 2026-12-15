"use client";

import type { Profiel } from "@/lib/profiel";

type Props = {
  profiel: Profiel;
  wijzig: (deel: Partial<Profiel>) => void;
  voorbeeld: () => void;
  wis: () => void;
};

type JaNeeVeld = { [K in keyof Profiel]: Profiel[K] extends boolean ? K : never }[keyof Profiel];
type GetalVeld = { [K in keyof Profiel]: Profiel[K] extends number ? K : never }[keyof Profiel];

type VeldProps = { p: Profiel; wijzig: (deel: Partial<Profiel>) => void };

function Vink({ p, wijzig, veld, label, uitleg }: VeldProps & { veld: JaNeeVeld; label: string; uitleg?: string }) {
  return (
    <label className="opt">
      <input type="checkbox" checked={p[veld]} onChange={(e) => wijzig({ [veld]: e.target.checked })} />
      <span>
        {label}
        {uitleg && <small>{uitleg}</small>}
      </span>
    </label>
  );
}

function Getal({ p, wijzig, veld, label, stap }: VeldProps & { veld: GetalVeld; label: string; stap: number }) {
  return (
    <div className="num">
      <label htmlFor={veld}>{label}</label>
      <input
        id={veld}
        type="number"
        min={0}
        step={stap}
        inputMode="decimal"
        value={p[veld] || ""}
        onChange={(e) => wijzig({ [veld]: Math.max(0, Number(e.target.value) || 0) })}
      />
    </div>
  );
}

/** Blok 1: de vragenlijst. Weet niets van de wet, levert alleen een bedrijfsprofiel. */
export function Vragenlijst({ profiel: p, wijzig, voorbeeld, wis }: Props) {
  return (
    <form autoComplete="off" onSubmit={(e) => e.preventDefault()}>
      <fieldset>
        <legend>Wat doet uw werkplaats?</legend>
        <p className="hint">Kies alles wat regelmatig gebeurt.</p>
        <Vink p={p} wijzig={wijzig} veld="a_versp" label="Zagen, boren, frezen, draaien, slijpen" uitleg="verspanend en spaanloos bewerken, ook knippen en buigen" />
        <Vink p={p} wijzig={wijzig} veld="a_snij" label="Thermisch snijden" uitleg="snijbranden, plasma- of lasersnijden" />
        <Vink p={p} wijzig={wijzig} veld="a_las" label="Lassen" />
        {p.a_las && (
          <div className="sub">
            <div className="num wide">
              <label htmlFor="las_mat">Wat last u meestal?</label>
              <select id="las_mat" value={p.las_mat} onChange={(e) => wijzig({ las_mat: e.target.value as Profiel["las_mat"] })}>
                <option value="I">TIG, plasma of autogeen lassen</option>
                <option value="III">MIG/MAG of elektrode op gewoon staal</option>
                <option value="IV">Geverfd materiaal</option>
                <option value="V">Roestvast staal met elektrode of gevulde draad</option>
                <option value="VII">Gevulde draad op (on)gelegeerd staal</option>
              </select>
            </div>
            <Getal p={p} wijzig={wijzig} veld="las_kg" label="Lasdraad en elektroden per jaar (kg)" stap={50} />
          </div>
        )}
        <Vink p={p} wijzig={wijzig} veld="a_sold" label="Solderen" />
        <Vink p={p} wijzig={wijzig} veld="a_straal" label="Stralen" uitleg="gritstralen, zandstralen" />
        <Vink p={p} wijzig={wijzig} veld="a_coat" label="Lakken, poedercoaten of ontvetten met oplosmiddel" />
        <Vink p={p} wijzig={wijzig} veld="a_galv" label="Galvaniseren, verzinken of verchromen in een bad" />
        {p.a_galv && (
          <div className="sub">
            <Vink p={p} wijzig={wijzig} veld="g_cyan" label="Cyanidebad van 100 liter of meer" />
            <Vink p={p} wijzig={wijzig} veld="g_tox" label="Bad van 1 m³ of meer met zeer giftige stoffen" uitleg="ADR-klasse 6.1 of acute toxiciteit cat. 1 tot 3" />
            <Vink p={p} wijzig={wijzig} veld="g_cr6" label="Wij werken met chroom(VI), bijv. hardverchromen" />
            <Getal p={p} wijzig={wijzig} veld="g_vol" label="Totaal volume van alle baden (m³)" stap={1} />
          </div>
        )}
        <Vink p={p} wijzig={wijzig} veld="a_beits" label="Beitsen of etsen" />
        <Vink p={p} wijzig={wijzig} veld="a_hard" label="Harden of gloeien" />
        {p.a_hard && (
          <div className="sub">
            <Vink p={p} wijzig={wijzig} veld="h_gas" label="Met zouten, oliën of gassen die niet inert zijn" uitleg="dus niet alleen stikstof, argon of CO₂" />
          </div>
        )}
        <Vink p={p} wijzig={wijzig} veld="a_smelt" label="Smelten of gieten van metaal" />
      </fieldset>

      <fieldset>
        <legend>Hoe groot is het bedrijf?</legend>
        <Vink p={p} wijzig={wijzig} veld="z_zwaar" label="Wij smeden, walsen, trekken of maken ketels en tanks" />
        <Getal p={p} wijzig={wijzig} veld="z_m2" label="Productievloer (m²)" stap={50} />
        <Getal p={p} wijzig={wijzig} veld="e_kwh" label="Stroomverbruik per jaar (kWh)" stap={1000} />
        <Getal p={p} wijzig={wijzig} veld="e_gas" label="Gasverbruik per jaar (m³)" stap={500} />
      </fieldset>

      <fieldset>
        <legend>Afval en lozingen</legend>
        <div className="num wide">
          <label htmlFor="w_water">Waar gaat afvalwater uit de werkplaats heen?</label>
          <select id="w_water" value={p.w_water} onChange={(e) => wijzig({ w_water: e.target.value as Profiel["w_water"] })}>
            <option value="geen">Er ontstaat geen afvalwater</option>
            <option value="riool">Naar het riool</option>
            <option value="opp">Naar oppervlaktewater of de bodem</option>
          </select>
        </div>
        <Vink p={p} wijzig={wijzig} veld="w_gev" label="Er ontstaat gevaarlijk afval" uitleg="bijv. koelsmeermiddel, afgewerkte olie, filterstof, verf- en lakresten" />
        <div className="num wide">
          <label htmlFor="o_opslag">Hoeveel gevaarlijke stoffen in verpakking slaat u op, gasflessen meegeteld?</label>
          <select id="o_opslag" value={p.o_opslag} onChange={(e) => wijzig({ o_opslag: e.target.value as Profiel["o_opslag"] })}>
            <option value="laag">Minder dan 1.000 kg</option>
            <option value="mid">1.000 tot 10.000 kg</option>
            <option value="hoog">10.000 kg of meer</option>
          </select>
        </div>
      </fieldset>

      <fieldset>
        <legend>Inkoop</legend>
        <Getal p={p} wijzig={wijzig} veld="i_ton" label="Staal of aluminium van buiten de EU (ton per jaar)" stap={5} />
        <Vink p={p} wijzig={wijzig} veld="i_zelf" label="Wij importeren dit zelf" uitleg="u staat zelf als importeur op de douaneaangifte; koopt u bij een groothandel in de EU, dan is die meestal de importeur" />
        <div className="btns">
          <button type="button" className="main" onClick={voorbeeld}>Voorbeeld: constructiewerkplaats</button>
          <button type="button" onClick={wis}>Alles wissen</button>
        </div>
      </fieldset>
    </form>
  );
}
