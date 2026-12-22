import { defineConfig } from "vitest/config"

/** `--mode arcade` builds the one-file module for a host page. Otherwise it builds the site. */
export default defineConfig(({ mode }) => ({
  // Relative paths, so the built site works from any folder.
  base: "./",
  build:
    mode === "arcade"
      ? { outDir: "dist-arcade", lib: { entry: "src/arcade.ts", formats: ["es"], fileName: () => "arcade.js" } }
      : { outDir: "dist" },
  test: { include: ["tests/unit/**/*.test.ts"] },
}))
