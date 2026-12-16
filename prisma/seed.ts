// Körs vid varje bygge: återställer demoföretagen, ett per branschpaket (docs/demo.md). Verkstaden har alla
// moduler utom kökets och förskolans egna. Köket och förskolan har sina pakets moduler. Guiden är halvvägs i
// alla tre. Rör inga riktiga företag.
import { resetDemo } from "../src/core/demo";
import { DEMO_MODULES, seedModuleDemos } from "../src/modules/demo";
import { KITCHEN_ACTIONS, seedKitchenDemo } from "../src/modules/demo-kitchen";
import { PRESCHOOL_ACTIONS, seedPreschoolDemo } from "../src/modules/demo-preschool";
import { DEMO_PACK, seedDemoGuide } from "../src/packs/demo";
import { packOf } from "../src/packs/registry";

async function main() {
  await resetDemo({
    modules: DEMO_MODULES,
    pack: DEMO_PACK,
    seed: async (db, ids) => {
      await seedModuleDemos(db, ids);
      await seedDemoGuide(db, ids);
    },
  });
  await resetDemo({
    demo: "kitchen", modules: packOf("kitchen").modules, actions: KITCHEN_ACTIONS,
    seed: async (db, ids) => {
      await seedKitchenDemo(db, ids);
      await seedDemoGuide(db, ids, "kitchen");
    },
  });
  await resetDemo({
    demo: "preschool", modules: packOf("preschool").modules, actions: PRESCHOOL_ACTIONS,
    seed: async (db, ids) => {
      await seedPreschoolDemo(db, ids);
      await seedDemoGuide(db, ids, "preschool");
    },
  });
}

main()
  .then(() => {
    console.log("Demoföretagen är återställda.");
    process.exit(0);
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
