import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // nginx.conf caches everything under /static for a year.
  build: { outDir: "build", assetsDir: "static" },
  // In development, API calls go to a backend running on port 3000.
  server: { proxy: { "/api": "http://localhost:3000" } },
  test: { environment: "jsdom", globals: true },
});
