import { describe, expect, it } from "vitest";
import { LEEG_PROFIEL, VOORBEELD_PROFIEL } from "@/lib/profiel";
import { profielAlsTekst } from "./profielTekst";

describe("profielAlsTekst", () => {
  it("zet het voorbeeldprofiel om in leesbare tekst", () => {
    const tekst = profielAlsTekst(VOORBEELD_PROFIEL);
    expect(tekst).toContain("- Lassen");
    expect(tekst).toContain("MIG/MAG of elektrode op gewoon staal (klasse III)");
    expect(tekst).toContain("Lasdraad en elektroden per jaar (kg): 1.800");
    expect(tekst).toContain("Afvalwater: naar het riool");
    expect(tekst).not.toContain("a_las"); // geen interne veldnamen
  });

  it("laat niet-aangevinkte activiteiten en nullen weg", () => {
    const tekst = profielAlsTekst(LEEG_PROFIEL);
    expect(tekst).toContain("(niets aangevinkt)");
    expect(tekst).not.toContain("Hoeveelheden");
    expect(tekst).not.toContain("Wat er meestal gelast wordt");
  });
});
