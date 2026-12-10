import { z } from "zod";

/**
 * Een voorwaarde is data, geen code. Vier vormen:
 *   { "feit": "a_las" }                          -> vraag is met ja beantwoord
 *   { "feit": "g_vol", "groterDan": 30 }         -> vergelijking met een getal
 *   { "feit": "w_water", "is": "riool" }         -> keuze is precies deze waarde
 *   { "alle": [...] } / { "eenVan": [...] } / { "niet": {...} }  -> combineren
 */
export type Voorwaarde =
  | { alle: Voorwaarde[] }
  | { eenVan: Voorwaarde[] }
  | { niet: Voorwaarde }
  | {
      feit: string;
      is?: string | number | boolean;
      eenVanWaarden?: string[];
      groterDan?: number;
      minstens?: number;
    };

export const VoorwaardeSchema: z.ZodType<Voorwaarde> = z.lazy(() =>
  z.union([
    z.strictObject({ alle: z.array(VoorwaardeSchema).min(1) }),
    z.strictObject({ eenVan: z.array(VoorwaardeSchema).min(1) }),
    z.strictObject({ niet: VoorwaardeSchema }),
    z.strictObject({
      feit: z.string(),
      is: z.union([z.string(), z.number(), z.boolean()]).optional(),
      eenVanWaarden: z.array(z.string()).min(1).optional(),
      groterDan: z.number().optional(),
      minstens: z.number().optional(),
    }),
  ]),
);

const TekstMetVoorwaarde = z.strictObject({
  tekst: z.string().min(1),
  als: VoorwaardeSchema.optional(),
});

const Datum = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "datum als JJJJ-MM-DD");

export const SOORTEN = [
  "Vergunning", "Melding", "Maatregel", "Controleren",
  "Rapporteren", "Administratie", "Komt eraan",
] as const;
export const STATUSSEN = ["geldend", "aangekondigd", "in behandeling"] as const;

export const RegelSchema = z
  .strictObject({
    id: z.string().regex(/^[a-z0-9-]+$/),
    soort: z.enum(SOORTEN),
    status: z.enum(STATUSSEN),
    herkomst: z.string().min(1),
    loket: z.string().min(1),
    verwacht: z.string().optional(),
    bron: z.strictObject({ label: z.string().min(1), url: z.url() }),
    gecontroleerdOp: Datum,
    titel: z.string().min(1),
    voorwaarde: VoorwaardeSchema,
    waarom: z.array(TekstMetVoorwaarde).min(1),
    stappen: z.array(TekstMetVoorwaarde).min(1),
    actiepunt: z.string().optional(),
  })
  .refine((r) => r.status === "geldend" || r.verwacht, {
    message: "Een regel die nog niet geldt, heeft een verwachte datum ('verwacht') nodig",
  });

export const RegelbankSchema = z.strictObject({
  sector: z.string(),
  gecontroleerdOp: Datum,
  labels: z.record(z.string(), z.record(z.string(), z.string())),
  regels: z.array(RegelSchema).min(1),
});

export type Regel = z.infer<typeof RegelSchema>;
export type Regelbank = z.infer<typeof RegelbankSchema>;
