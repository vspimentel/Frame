import { defineConfig } from "vite";
import { visualizer } from "rollup-plugin-visualizer";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  base: "./",
  plugins: [
    react(),
    tailwindcss(),
    visualizer({
      filename: "dist-renderer/stats.html",
      template: "treemap",
      gzipSize: true,
      open: false,
    })
  ],
  build: {
    outDir: "dist-renderer",
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});
