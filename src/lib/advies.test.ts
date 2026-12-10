import { describe, expect, it } from "vitest";
import { regelbank } from "@/regelbank";
import { LEEG_PROFIEL, VOORBEELD_PROFIEL, naarProfiel } from "./profiel";
import { maakAdvies, vulIn } from "./advies";

const stappenVan = (id: string, deel: Partial<typeof LEEG_PROFIEL>) =>
  maakAdvies({ ...LEEG_PROFIEL, ...deel }, regelbank).nu.find((a) => a.regel.id === id)!.stappen;

describe("advies", () => {
  it("leeg profiel: geen plichten", () => {
    const a = maakAdvies(LEEG_PROFIEL, regelbank);
    expect(a.oordeel).toBe("Nog geen plichten gevonden");
    expect(a.nu).toHaveLength(0);
    expect(a.todo).toHaveLength(0);
  });

  it("voorbeeld constructiewerkplaats: melding, geen vergunning", () => {
    const a = maakAdvies(VOORBEELD_PROFIEL, regelbank);
    expect(a.oordeel).toBe("Melding nodig, geen vergunning");
    expect(a.nu.map((r) => r.regel.id)).toEqual(
      expect.arrayContaining(["m-alg", "r-418", "r-416", "r-413", "r-421", "e-ebp", "c-cbam", "r-opslag", "w-riool", "a-gev"]),
    );
    expect(a.straks.map((r) => r.regel.id)).toEqual(["f-pfas", "f-ebp"]);
    expect(a.todo.at(-1)).toMatch(/Vergunningcheck/);
  });

  it("een vergunningregel zet het oordeel op 'Vergunning nodig'", () => {
    const a = maakAdvies({ ...LEEG_PROFIEL, a_hard: true, h_gas: true }, regelbank);
    expect(a.oordeel).toBe("Vergunning nodig");
    expect(a.todo[0]).toMatch(/omgevingsvergunning voor harden of gloeien/);
  });

  it("vult getallen in met Nederlandse notatie en labels", () => {
    const p = { ...LEEG_PROFIEL, las_mat: "V" as const, las_kg: 1800 };
    expect(vulIn("{las_mat}: {las_kg} kg", p, regelbank.labels)).toBe("klasse V: 1.800 kg");
  });
});

describe("lasregel (stappen hangen af van klasse en hoeveelheid)", () => {
  it("klasse I: geen emissie-eisen", () => {
    const s = stappenVan("r-416", { a_las: true, las_mat: "I" });
    expect(s.join(" ")).toMatch(/geen emissie-eisen/);
    expect(s.join(" ")).not.toMatch(/bovendaks/);
  });
  it("klasse III onder 6.500 kg: recirculeren mag", () => {
    expect(stappenVan("r-416", { a_las: true, las_mat: "III", las_kg: 6500 }).join(" ")).toMatch(/Recirculeren .* tot 6\.500/);
  });
  it("klasse III boven 6.500 kg: waarschuwing", () => {
    expect(stappenVan("r-416", { a_las: true, las_mat: "III", las_kg: 6501 }).join(" ")).toMatch(/Let op: boven 6\.500/);
  });
  it("klasse V: chroom(VI) en grens van 200 kg", () => {
    const s = stappenVan("r-416", { a_las: true, las_mat: "V", las_kg: 300 }).join(" ");
    expect(s).toMatch(/chroom\(VI\)/);
    expect(s).toMatch(/Let op: boven 200/);
  });
  it("klasse IV: geen recirculatiegrens", () => {
    expect(stappenVan("r-416", { a_las: true, las_mat: "IV", las_kg: 99999 }).join(" ")).not.toMatch(/Recirculeren|Let op/);
  });
});

describe("naarProfiel", () => {
  it("negeert rommel uit localStorage", () => {
    const p = naarProfiel({ a_las: "ja", las_kg: "-5", w_water: "zee", e_kwh: "1200", hack: 1 });
    expect(p.a_las).toBe(false);
    expect(p.las_kg).toBe(0);
    expect(p.w_water).toBe("geen");
    expect(p.e_kwh).toBe(1200);
    expect("hack" in p).toBe(false);
  });
});
