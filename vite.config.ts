import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // PROTOTYPE: lets a phone on the same Wi-Fi open it.
    host: true,
    watch: {
      usePolling: true,
      interval: 300,
    },
  },
  test: {
    environment: "happy-dom",
    setupFiles: ["src/test/setup.ts"],
  },
});
