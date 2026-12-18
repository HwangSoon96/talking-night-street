import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)).replace(/\/$/, "") } },
  test: {
    environment: "jsdom",
    environmentOptions: { jsdom: { url: "http://localhost:3000" } },
    setupFiles: ["tests/setup.ts"],
    include: ["app/**/*.test.{ts,tsx}", "mocks/**/*.test.ts", "tests/**/*.test.{ts,tsx}"],
    css: { modules: { classNameStrategy: "non-scoped" } },
    env: { NEXT_PUBLIC_API_MODE: "mock", NEXT_PUBLIC_API_BASE: "http://localhost:8000/api" },
  },
});
