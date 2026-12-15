/**
 * Eén test per regel: bij welk profiel geldt de regel wel, en bij welk (vaak net
 * over de grens) niet. Voeg je een regel toe aan regelbank.json, dan faalt de test
 * "elke regel heeft testgevallen" tot je hier ook gevallen toevoegt.
 */
import { describe, expect, it } from "vitest";
import { regelbank } from "./index";
import { klopt, gebruikteFeiten } from "@/lib/voorwaarde";
import { LEEG_PROFIEL, ALLE_VELDEN, type Profiel } from "@/lib/profiel";
import { maakAdvies } from "@/lib/advies";

const met = (deel: Partial<Profiel>): Profiel => ({ ...LEEG_PROFIEL, ...deel });

type Gevallen = { geldt: Partial<Profiel>[]; geldtNiet: Partial<Profiel>[] };

const GEVALLEN: Record<string, Gevallen> = {
  "v-galv": {
    geldt: [{ a_galv: true, g_cyan: true }, { a_galv: true, g_tox: true }],
    geldtNiet: [{ a_galv: true }, { g_cyan: true }],
  },
  "v-ippc": {
    geldt: [{ a_galv: true, g_vol: 31 }],
    geldtNiet: [{ a_galv: true, g_vol: 30 }, { g_vol: 100 }],
  },
  "v-hard": { geldt: [{ a_hard: true, h_gas: true }], geldtNiet: [{ a_hard: true }] },
  "v-m2": {
    geldt: [{ z_zwaar: true, z_m2: 2000 }],
    geldtNiet: [{ z_zwaar: true, z_m2: 1999 }, { z_m2: 5000 }],
  },
  "m-alg": { geldt: [{ a_versp: true }, { a_smelt: true }], geldtNiet: [{}, { w_gev: true }] },
  "r-418": { geldt: [{ a_versp: true }, { a_snij: true }], geldtNiet: [{ a_las: true }] },
  "r-416": { geldt: [{ a_las: true }], geldtNiet: [{ a_sold: true }] },
  "r-417": { geldt: [{ a_sold: true }], geldtNiet: [{ a_las: true }] },
  "r-413": { geldt: [{ a_straal: true }], geldtNiet: [{}] },
  "r-421": { geldt: [{ a_coat: true }], geldtNiet: [{}] },
  "r-411": { geldt: [{ a_galv: true }], geldtNiet: [{}] },
  "r-415": { geldt: [{ a_beits: true }], geldtNiet: [{}] },
  "r-412": { geldt: [{ a_smelt: true }], geldtNiet: [{}] },
  "e-ebp": {
    geldt: [{ e_kwh: 50000 }, { e_gas: 25000 }],
    geldtNiet: [{ e_kwh: 49999, e_gas: 24999 }],
  },
  "c-cbam": { geldt: [{ i_zelf: true, i_ton: 51 }], geldtNiet: [{ i_zelf: true, i_ton: 50 }, { i_zelf: false, i_ton: 80 }] },
  "v-opslag": { geldt: [{ o_opslag: "hoog" }], geldtNiet: [{ o_opslag: "mid" }] },
  "r-opslag": { geldt: [{ o_opslag: "mid" }], geldtNiet: [{ o_opslag: "laag" }, { o_opslag: "hoog" }] },
  "w-riool": { geldt: [{ w_water: "riool" }], geldtNiet: [{ w_water: "opp" }, { w_water: "geen" }] },
  "w-opp": { geldt: [{ w_water: "opp" }], geldtNiet: [{ w_water: "riool" }] },
  "a-gev": { geldt: [{ w_gev: true }], geldtNiet: [{}] },
  "f-rie": { geldt: [{ a_galv: true, g_vol: 31 }], geldtNiet: [{ a_galv: true, g_vol: 30 }] },
  "f-cr6": { geldt: [{ a_galv: true, g_cr6: true }], geldtNiet: [{ g_cr6: true }] },
  "f-pfas": { geldt: [{ a_galv: true }, { a_coat: true }], geldtNiet: [{ a_las: true }] },
  "f-ebp": { geldt: [{ e_kwh: 60000 }], geldtNiet: [{ e_kwh: 1000 }] },
};

describe("regelbank: vorm en kwaliteit", () => {
  it("elke regel heeft een unieke id", () => {
    const ids = regelbank.regels.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("elke regel heeft testgevallen", () => {
    const zonder = regelbank.regels.map((r) => r.id).filter((id) => !GEVALLEN[id]);
    expect(zonder).toEqual([]);
  });

  it("er zijn geen testgevallen voor regels die niet (meer) bestaan", () => {
    const ids = new Set(regelbank.regels.map((r) => r.id));
    expect(Object.keys(GEVALLEN).filter((id) => !ids.has(id))).toEqual([]);
  });

  it.each(regelbank.regels.map((r) => [r.id, r] as const))(
    "%s gebruikt alleen vragen die in de vragenlijst staan",
    (_, r) => {
      const feiten = [
        ...gebruikteFeiten(r.voorwaarde),
        ...[...r.waarom, ...r.stappen].flatMap((t) => (t.als ? gebruikteFeiten(t.als) : [])),
        ...[...r.waarom, ...r.stappen].flatMap((t) => [...t.tekst.matchAll(/\{(\w+)\}/g)].map((m) => m[1])),
      ];
      expect(feiten.filter((f) => !ALLE_VELDEN.includes(f))).toEqual([]);
    },
  );
});

describe.each(Object.entries(GEVALLEN))("regel %s", (id, gevallen) => {
  const regel = regelbank.regels.find((r) => r.id === id)!;

  it.each(gevallen.geldt)("geldt bij %o", (deel) => {
    expect(klopt(regel.voorwaarde, met(deel))).toBe(true);
  });

  it.each(gevallen.geldtNiet)("geldt niet bij %o", (deel) => {
    expect(klopt(regel.voorwaarde, met(deel))).toBe(false);
  });

  it("levert minstens één stap op als hij geldt", () => {
    const advies = maakAdvies(met(gevallen.geldt[0]), regelbank);
    const ra = [...advies.nu, ...advies.straks].find((a) => a.regel.id === id)!;
    expect(ra.stappen.length).toBeGreaterThan(0);
    expect(ra.waarom).not.toMatch(/\{\w+\}/);
  });
});
