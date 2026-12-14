// Körs vid varje bygge: återställer demoföretaget, med alla moduler påslagna och deras exempel.
// Rör inga riktiga företag.
import { resetDemo } from "../src/core/demo";
import { seedModuleDemos } from "../src/modules/demo";
import { MODULES } from "../src/modules/registry";

resetDemo({ modules: MODULES.map((m) => m.key), seed: seedModuleDemos })
  .then(() => {
    console.log("Demon är återställd.");
    process.exit(0);
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
