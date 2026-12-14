// Körs vid varje bygge: återställer demoföretaget. Rör inga riktiga företag.
import { resetDemo } from "../src/core/demo";

resetDemo()
  .then(() => {
    console.log("Demon är återställd.");
    process.exit(0);
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
