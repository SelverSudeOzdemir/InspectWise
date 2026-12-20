declare const process: { env: Record<string, string | undefined> };
import { defineConfig } from "vite";
export default defineConfig({
  build: {
    rollupOptions: { output: { manualChunks: { charts: ["recharts"] } } },
  },
  server: {
    proxy: { "/api": process.env.INSPECTWISE_API ?? "http://127.0.0.1:8000" },
  },
});
