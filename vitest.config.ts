import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // "server-only" stoppar import i klientkod; i tester körs allt på servern.
      "server-only": fileURLToPath(new URL("./src/test/server-only-stub.ts", import.meta.url)),
    },
  },
  test: {
    // Testerna mot databasen (*.db.test.ts) körs för sig med `npm run test:db`, när databasen finns.
    include: process.env.DB_TESTS ? ["src/**/*.db.test.ts"] : ["src/**/*.test.ts"],
    exclude: process.env.DB_TESTS ? [] : ["src/**/*.db.test.ts"],
    // Databastesterna delar databas och körs en fil i taget.
    fileParallelism: !process.env.DB_TESTS,
  },
});
