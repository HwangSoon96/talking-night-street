import pluginQuery from "@tanstack/eslint-plugin-query";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  ...pluginQuery.configs["flat/recommended"],
  {
    files: ["app/**/*.{ts,tsx}"],
    ignores: ["**/*.test.{ts,tsx}", "app/_shared/mocking/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["@/mocks/*", "**/mocks/**"], message: "화면은 API만 쓴다" }] },
      ],
      "no-restricted-globals": ["error", { name: "fetch", message: "app/_shared/api를 쓴다" }],
    },
  },
  {
    files: ["app/_shared/api/client.ts"],
    rules: { "no-restricted-globals": "off" },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "public/mockServiceWorker.js",
    "app/_shared/api/schema.d.ts",
    "playwright-report/**",
    "test-results/**",
  ]),
]);
