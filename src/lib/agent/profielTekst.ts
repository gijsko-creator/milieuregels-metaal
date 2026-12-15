import { formatGetal } from "@/lib/advies";
import { JA_NEE_VELDEN, GETAL_VELDEN, type Profiel } from "@/lib/profiel";

/**
 * Stap 3: het bedrijfsprofiel omzetten naar gewone taal voor de agent.
 *
 * In de code heet lassen "a_las: true". Daar kan een taalmodel wel iets mee,
 * maar leesbare tekst ("Lassen: ja") geeft betere antwoorden en minder gokwerk.
 *
 * Het type Record<…, string> dwingt af dat élk veld een omschrijving heeft:
 * voeg je een vraag toe aan de vragenlijst en vergeet je hem hier, dan faalt `npm run typecheck`.
 */
export const JA_NEE: Record<(typeof JA_NEE_VELDEN)[number], string> = {
  a_versp: "Zagen, boren, frezen, draaien, slijpen, knippen of buigen",
  a_snij: "Thermisch snijden (snijbranden, plasma- of lasersnijden)",
  a_las: "Lassen",
  a_sold: "Solderen",
  a_straal: "Stralen (grit- of zandstralen)",
  a_coat: "Lakken, poedercoaten of ontvetten met oplosmiddel",
  a_galv: "Galvaniseren, verzinken of verchromen in een bad",
  g_cyan: "Cyanidebad van 100 liter of meer",
  g_tox: "Bad van 1 m³ of meer met zeer giftige stoffen",
  g_cr6: "Werkt met chroom(VI)",
  a_beits: "Beitsen of etsen",
  a_hard: "Harden of gloeien",
  h_gas: "Harden/gloeien met zouten, oliën of niet-inerte gassen",
  a_smelt: "Smelten of gieten van metaal",
  z_zwaar: "Smeden, walsen, trekken of ketels en tanks maken",
  w_gev: "Er ontstaat gevaarlijk afval",
  i_zelf: "Importeert staal of aluminium zelf van buiten de EU (staat zelf als importeur op de douaneaangifte)",
};

export const GETAL: Record<(typeof GETAL_VELDEN)[number], string> = {
  las_kg: "Lasdraad en elektroden per jaar (kg)",
  g_vol: "Totaal volume galvanische baden (m³)",
  z_m2: "Productievloer (m²)",
  e_kwh: "Stroomverbruik per jaar (kWh)",
  e_gas: "Gasverbruik per jaar (m³)",
  i_ton: "Staal of aluminium van buiten de EU (ton per jaar)",
};

const LAS_MAT: Record<Profiel["las_mat"], string> = {
  I: "TIG, plasma of autogeen lassen (klasse I/II)",
  III: "MIG/MAG of elektrode op gewoon staal (klasse III)",
  IV: "geverfd materiaal (klasse IV)",
  V: "roestvast staal met elektrode of gevulde draad (klasse V)",
  VII: "gevulde draad op (on)gelegeerd staal (klasse VII)",
};
const AFVALWATER: Record<Profiel["w_water"], string> = {
  geen: "er ontstaat geen afvalwater",
  riool: "naar het riool",
  opp: "naar oppervlaktewater of de bodem",
};
const OPSLAG: Record<Profiel["o_opslag"], string> = {
  laag: "minder dan 1.000 kg",
  mid: "1.000 tot 10.000 kg",
  hoog: "10.000 kg of meer",
};

/** Maakt van een profiel een korte, leesbare lijst. Lege antwoorden (nee / 0) laten we weg. */
export function profielAlsTekst(p: Profiel): string {
  const regels: string[] = [];

  const ja = JA_NEE_VELDEN.filter((v) => p[v]).map((v) => `- ${JA_NEE[v]}`);
  regels.push("Activiteiten en kenmerken (aangevinkt):", ...(ja.length ? ja : ["- (niets aangevinkt)"]));

  if (p.a_las) regels.push(`Wat er meestal gelast wordt: ${LAS_MAT[p.las_mat]}`);

  const getallen = GETAL_VELDEN.filter((v) => p[v] > 0).map((v) => `- ${GETAL[v]}: ${formatGetal(p[v])}`);
  if (getallen.length) regels.push("Hoeveelheden:", ...getallen);

  regels.push(`Afvalwater: ${AFVALWATER[p.w_water]}`);
  regels.push(`Opslag gevaarlijke stoffen in verpakking: ${OPSLAG[p.o_opslag]}`);

  return regels.join("\n");
}
