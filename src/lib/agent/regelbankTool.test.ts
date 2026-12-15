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

  it("vindt regels via de vraag uit de vragenlijst (lassen → lasrook)", () => {
    const ids = zoek("lassen").regels.map((r: { id: string }) => r.id);
    expect(ids).toContain("r-416");
  });

  it.each(["lassen", "stralen", "coaten", "afvalwater", "cbam", "energie", "pfas"])("vindt iets voor %s", (woord) => {
    expect(zoek(woord).gevonden).toBeGreaterThan(0);
  });

  it("vult profielwaarden in de teksten in", () => {
    expect(zoek("cbam").regels[0].waarom).toContain("80 ton");
  });

  it("meldt het netjes als er niets is", () => {
    expect(zoek("pannenkoeken").gevonden).toBe(0);
    expect(zoek("", LEEG_PROFIEL).gevonden).toBe(0);
  });
});

describe("bronnen in de regelbank", () => {
  it("staan allemaal op een officiële site die de agent mag openen", async () => {
    const { regelbank } = await import("@/regelbank");
    const { ZOEK_SITES } = await import("./claude");
    const toegestaan = (url: string) => {
      const host = new URL(url).hostname;
      return ZOEK_SITES.some((site) => host === site || host.endsWith(`.${site}`));
    };
    const fout = regelbank.regels.filter((r) => !toegestaan(r.bron.url)).map((r) => `${r.id}: ${r.bron.url}`);
    expect(fout).toEqual([]);
  });
});
