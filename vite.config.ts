import { configDefaults, defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    watch: {
      usePolling: true,
      interval: 300,
    },
  },
  test: {
    environment: "happy-dom",
    setupFiles: ["src/test/setup.ts"],
    // Other checkouts of this repo live in .claude/worktrees, each with its own copy of every test.
    exclude: [...configDefaults.exclude, ".claude/**"],
    // One worker per core, each with its own simulated browser, can lock up a laptop.
    maxWorkers: 4,
  },
});
