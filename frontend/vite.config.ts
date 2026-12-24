import fs from "node:fs";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/** Gives every page its own HTML file, so links open directly on any static host without redirect rules. */
function pageFiles(): Plugin {
  let outDir = "";
  return {
    name: "page-files",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const { results } = JSON.parse(fs.readFileSync(path.resolve(__dirname, "public/data/routes.json"), "utf-8")) as {
        results: { code: string }[];
      };
      const pages = ["about", "routes", ...results.map((r) => `routes/${r.code}`)];
      for (const file of ["404.html", ...pages.map((page) => `${page}/index.html`)]) {
        const target = path.join(outDir, file);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.copyFileSync(path.join(outDir, "index.html"), target);
      }
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), mode === "static" && pageFiles()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Some web servers send .mjs with a non-JavaScript type, which blocks the map worker.
        assetFileNames: (asset) =>
          asset.names.some((name) => name.endsWith(".mjs"))
            ? "assets/[name]-[hash].js"
            : "assets/[name]-[hash][extname]",
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
      "/ws": {
        target: "http://127.0.0.1:8000",
        ws: true,
        changeOrigin: true,
      },
    },
  },
}));
