import type { Voorwaarde } from "@/regelbank/schema";
import type { Profiel } from "./profiel";

/** Rekent een voorwaarde uit de regelbank uit tegen een bedrijfsprofiel. */
export function klopt(v: Voorwaarde, p: Profiel): boolean {
  if ("alle" in v) return v.alle.every((d) => klopt(d, p));
  if ("eenVan" in v) return v.eenVan.some((d) => klopt(d, p));
  if ("niet" in v) return !klopt(v.niet, p);

  const waarde = (p as Record<string, unknown>)[v.feit];
  if (v.is !== undefined) return waarde === v.is;
  if (v.eenVanWaarden) return v.eenVanWaarden.includes(String(waarde));
  if (v.groterDan !== undefined) return Number(waarde) > v.groterDan;
  if (v.minstens !== undefined) return Number(waarde) >= v.minstens;
  return waarde === true;
}

/** Alle feiten (profielvelden) die een voorwaarde gebruikt. Handig voor tests. */
export function gebruikteFeiten(v: Voorwaarde): string[] {
  if ("alle" in v) return v.alle.flatMap(gebruikteFeiten);
  if ("eenVan" in v) return v.eenVan.flatMap(gebruikteFeiten);
  if ("niet" in v) return gebruikteFeiten(v.niet);
  return [v.feit];
}
