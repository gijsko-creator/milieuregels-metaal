import data from "./regelbank.json";
import { RegelbankSchema } from "./schema";

/** De regelbank, gecontroleerd tegen het schema bij het laden. Een fout in de JSON stopt de build. */
export const regelbank = RegelbankSchema.parse(data);
