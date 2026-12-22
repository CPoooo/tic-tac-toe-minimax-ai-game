import { readFileSync } from "node:fs"
import type { Plugin } from "vite"
import { defineConfig } from "vitest/config"

/**
 * The built page plays the very file a host page takes, instead of bundling the game a second
 * time. So anyone can check that the live page and a copy elsewhere are the same game.
 */
const playArcadeFile: Plugin = {
  name: "play-arcade-file",
  apply: "build",
  enforce: "pre",
  resolveId: (id) => (id === "../arcade" ? { id: "../arcade.js", external: true } : undefined),
  generateBundle() {
    const source = readFileSync(new URL("dist-arcade/arcade.js", import.meta.url))
    this.emitFile({ type: "asset", fileName: "arcade.js", source })
  },
}

/** `--mode arcade` builds the one-file module for a host page. Otherwise it builds the site around that file. */
export default defineConfig(({ mode }) => {
  const arcade = mode === "arcade"
  return {
    // Relative paths, so the built site works from any folder.
    base: "./",
    // The arcade file stands alone, so nothing from public/ goes beside it.
    publicDir: arcade ? false : "public",
    plugins: arcade ? [] : [playArcadeFile],
    build: arcade
      ? { outDir: "dist-arcade", lib: { entry: "src/arcade.ts", formats: ["es"], fileName: () => "arcade.js" } }
      : { outDir: "dist" },
    test: { include: ["tests/unit/**/*.test.ts"] },
  }
})
