import type { Regel, Regelbank } from "@/regelbank/schema";
import type { Profiel } from "./profiel";
import { klopt } from "./voorwaarde";

export type RegelAdvies = {
  regel: Regel;
  waarom: string;
  stappen: string[];
};

export type Advies = {
  oordeel: "Vergunning nodig" | "Melding nodig, geen vergunning" | "Nog geen plichten gevonden";
  toelichting: string;
  todo: string[];
  nu: RegelAdvies[];
  straks: RegelAdvies[];
  geldtVoor: Set<string>;
};

export const formatGetal = (n: number) => n.toLocaleString("nl-NL");

/** Vult {veld} in een tekst met de waarde uit het profiel. Getallen in Nederlandse notatie. */
export function vulIn(tekst: string, p: Profiel, labels: Regelbank["labels"]): string {
  return tekst.replace(/\{(\w+)\}/g, (_, veld: string) => {
    const w = (p as Record<string, unknown>)[veld];
    if (typeof w === "number") return formatGetal(w);
    return labels[veld]?.[String(w)] ?? String(w);
  });
}

function regelAdvies(r: Regel, p: Profiel, labels: Regelbank["labels"]): RegelAdvies {
  const waarom = r.waarom.find((w) => !w.als || klopt(w.als, p)) ?? r.waarom[r.waarom.length - 1];
  return {
    regel: r,
    waarom: vulIn(waarom.tekst, p, labels),
    stappen: r.stappen.filter((s) => !s.als || klopt(s.als, p)).map((s) => vulIn(s.tekst, p, labels)),
  };
}

/** Het hart van de app: profiel + regelbank -> advies. Geen wetskennis hier, alleen logica. */
export function maakAdvies(p: Profiel, bank: Regelbank): Advies {
  const geldend = bank.regels.filter((r) => klopt(r.voorwaarde, p));
  const nu = geldend.filter((r) => r.status === "geldend").map((r) => regelAdvies(r, p, bank.labels));
  const straks = geldend.filter((r) => r.status !== "geldend").map((r) => regelAdvies(r, p, bank.labels));

  const vergunningen = nu.filter((a) => a.regel.soort === "Vergunning");
  const melding = nu.some((a) => a.regel.soort === "Melding");

  const oordeel = vergunningen.length
    ? "Vergunning nodig"
    : melding
      ? "Melding nodig, geen vergunning"
      : "Nog geen plichten gevonden";
  const toelichting = vergunningen.length
    ? "Een vergunning vervangt de melding voor die activiteit."
    : melding
      ? "Op basis van uw antwoorden volstaan algemene regels en een melding."
      : "Vink aan wat uw werkplaats doet.";

  const todo: string[] = [];
  if (vergunningen.length) {
    const wat = vergunningen.map((a) => a.regel.titel.toLowerCase()).join("; ");
    todo.push(`Vraag een omgevingsvergunning aan via het Omgevingsloket (${wat}).`);
  }
  for (const a of nu) if (a.regel.soort === "Melding" && a.regel.actiepunt) todo.push(a.regel.actiepunt);
  if (nu.some((a) => a.regel.soort === "Maatregel")) {
    todo.push("Controleer afzuiging, filters, opslag en lozingen tegen de maatregelen hieronder.");
  }
  for (const a of nu) if (a.regel.soort !== "Melding" && a.regel.actiepunt) todo.push(a.regel.actiepunt);
  if (geldend.length) todo.push("Doe de Vergunningcheck voor lokale regels van gemeente en waterschap.");

  return { oordeel, toelichting, todo, nu, straks, geldtVoor: new Set(geldend.map((r) => r.id)) };
}

/** Platte tekst voor de knop "Kopieer advies". */
export function adviesAlsTekst(a: Advies, gecontroleerdOp: string): string {
  return [
    a.oordeel,
    "",
    ...a.todo.map((t, i) => `${i + 1}. ${t}`),
    "",
    "Komt eraan:",
    ...a.straks.map((s) => `- ${s.regel.titel} (${s.regel.verwacht})`),
    "",
    `Geen juridisch advies. Regels gecontroleerd op ${gecontroleerdOp}.`,
  ].join("\n");
}
