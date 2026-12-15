import { describe, expect, it } from "vitest";
import { LEEG_PROFIEL, VOORBEELD_PROFIEL } from "@/lib/profiel";
import { zoekInRegelbank } from "./regelbankTool";

const zoek = (zoekterm: string, profiel = VOORBEELD_PROFIEL) => JSON.parse(zoekInRegelbank({ zoekterm }, profiel));

describe("zoek_regelbank", () => {
  it("geeft zonder zoekterm alleen de regels die voor het bedrijf gelden", () => {
    const res = zoek("");
    expect(res.gevonden).toBeGreaterThan(0);
    expect(res.regels.every((r: { geldtVoorDitBedrijf: boolean }) => r.geldtVoorDitBedrijf)).toBe(true);
  });

  it("vindt CBAM en zegt of het geldt", () => {
    expect(zoek("cbam").regels[0]).toMatchObject({ id: "c-cbam", geldtVoorDitBedrijf: true });
    expect(zoek("cbam", { ...VOORBEELD_PROFIEL, i_zelf: false }).regels[0].geldtVoorDitBedrijf).toBe(false);
  });

  it("vult profielwaarden in de teksten in", () => {
    expect(zoek("cbam").regels[0].waarom).toContain("80 ton");
  });

  it("meldt het netjes als er niets is", () => {
    expect(zoek("pannenkoeken").gevonden).toBe(0);
    expect(zoek("", LEEG_PROFIEL).gevonden).toBe(0);
  });
});
