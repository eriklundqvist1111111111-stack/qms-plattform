// Körs vid varje bygge: återställer demoföretaget, med verkstadens moduler påslagna och deras exempel, och
// guiden halvvägs. Rör inga riktiga företag.
import { resetDemo } from "../src/core/demo";
import { DEMO_MODULES, seedModuleDemos } from "../src/modules/demo";
import { DEMO_PACK, seedDemoGuide } from "../src/packs/demo";

resetDemo({
  modules: DEMO_MODULES,
  pack: DEMO_PACK,
  seed: async (db, ids) => {
    await seedModuleDemos(db, ids);
    await seedDemoGuide(db, ids);
  },
})
  .then(() => {
    console.log("Demon är återställd.");
    process.exit(0);
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
