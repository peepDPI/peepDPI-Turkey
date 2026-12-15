import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const host = process.env.TAURI_DEV_HOST;

// The edition is picked at build time: VITE_EDITION=turkey|global.
// DEFAULT_EDITION is rewritten to "global" in the exported Global repository.
const DEFAULT_EDITION = "turkey";
const edition = process.env.VITE_EDITION || DEFAULT_EDITION;
if (edition !== "turkey" && edition !== "global") {
  throw new Error(`VITE_EDITION must be "turkey" or "global", got "${edition}"`);
}

const editionHtml: Plugin = {
  name: "peepdpi-edition-html",
  transformIndexHtml(html) {
    if (edition !== "global") return html;
    return html
      .replace('<html lang="tr"', '<html lang="en"')
      .replace("<title>peepDPI</title>", "<title>peepDPI Global</title>");
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), editionHtml],
  define: {
    "import.meta.env.VITE_EDITION": JSON.stringify(edition),
  },
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
});
