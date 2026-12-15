/**
 * Het bedrijfsprofiel: de uitkomst van de vragenlijst.
 * Dit is het "contract" tussen vragenlijst en regelbank. De vragenlijst vult het,
 * de regelbank leest het. Geen van beide hoeft de ander te kennen.
 */

export const ACTIVITEITEN = [
  "a_versp", "a_snij", "a_las", "a_sold", "a_straal",
  "a_coat", "a_galv", "a_beits", "a_hard", "a_smelt",
] as const;

export const JA_NEE_VELDEN = [
  ...ACTIVITEITEN,
  "g_cyan", "g_tox", "g_cr6", "h_gas", "z_zwaar", "w_gev", "i_zelf",
] as const;

export const GETAL_VELDEN = ["las_kg", "g_vol", "z_m2", "e_kwh", "e_gas", "i_ton"] as const;

export const KEUZE_VELDEN = {
  las_mat: ["I", "III", "IV", "V", "VII"],
  w_water: ["geen", "riool", "opp"],
  o_opslag: ["laag", "mid", "hoog"],
} as const;

type JaNee = (typeof JA_NEE_VELDEN)[number];
type Getal = (typeof GETAL_VELDEN)[number];
type Keuze = keyof typeof KEUZE_VELDEN;

export type Profiel = { [K in JaNee]: boolean } & { [K in Getal]: number } & {
  [K in Keuze]: (typeof KEUZE_VELDEN)[K][number];
};

export type ProfielVeld = keyof Profiel;

export const ALLE_VELDEN: readonly string[] = [
  ...JA_NEE_VELDEN,
  ...GETAL_VELDEN,
  ...Object.keys(KEUZE_VELDEN),
];

export const LEEG_PROFIEL: Profiel = {
  ...(Object.fromEntries(JA_NEE_VELDEN.map((k) => [k, false])) as { [K in JaNee]: boolean }),
  ...(Object.fromEntries(GETAL_VELDEN.map((k) => [k, 0])) as { [K in Getal]: number }),
  las_mat: "III",
  w_water: "geen",
  o_opslag: "laag",
};

/** Profiel voor de knop "Voorbeeld: constructiewerkplaats". */
export const VOORBEELD_PROFIEL: Profiel = {
  ...LEEG_PROFIEL,
  a_versp: true, a_snij: true, a_las: true, las_mat: "III", las_kg: 1800,
  a_straal: true, a_coat: true, z_m2: 1200, e_kwh: 120000, e_gas: 18000,
  i_ton: 80, i_zelf: true, w_water: "riool", w_gev: true, o_opslag: "mid",
};

/** Maakt van willekeurige invoer (bijv. uit localStorage) een geldig profiel. */
export function naarProfiel(invoer: unknown): Profiel {
  const bron = (invoer && typeof invoer === "object" ? invoer : {}) as Record<string, unknown>;
  const p: Record<string, unknown> = { ...LEEG_PROFIEL };
  for (const k of JA_NEE_VELDEN) p[k] = bron[k] === true;
  for (const k of GETAL_VELDEN) {
    const n = Number(bron[k]);
    p[k] = Number.isFinite(n) && n > 0 ? n : 0;
  }
  for (const [k, opties] of Object.entries(KEUZE_VELDEN)) {
    if ((opties as readonly unknown[]).includes(bron[k])) p[k] = bron[k];
  }
  return p as Profiel;
}
