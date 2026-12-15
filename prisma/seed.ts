// Körs vid varje bygge: återställer demoföretaget, med alla moduler påslagna och deras exempel, och
// guiden halvvägs. Rör inga riktiga företag.
import { resetDemo } from "../src/core/demo";
import { seedModuleDemos } from "../src/modules/demo";
import { MODULES } from "../src/modules/registry";
import { DEMO_PACK, seedDemoGuide } from "../src/packs/demo";

resetDemo({
  modules: MODULES.map((m) => m.key),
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
