import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      { test: { maxWorkers: 1, name: "unit" } },
      { test: { include: ["e2e/**"], name: "e2e" } },
    ],
  },
});
