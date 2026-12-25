/// <reference types="vitest/config" />
import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { securityHeaders } from "./scripts/security-headers.ts"

/**
 * The session is a cookie of the origin that serves the client, so the page and
 * the API need one origin here too: the server forwards `/v1` to a Platform. The
 * browser sends the origin of the page, which that Platform has to know as
 * `RATATOSKR__IDENTITY__WEB_ORIGIN`.
 */
const proxy = {
  "/v1": {
    target: process.env.RATATOSKR_PLATFORM_URL ?? "http://127.0.0.1:8080",
  },
}

// https://vite.dev/config/
export default defineConfig({
  server: { proxy },
  // The built bundle gets the headers that nginx sends. The dev server does not,
  // because Vite puts styles and its reload code inline.
  preview: { proxy, headers: securityHeaders() },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.ts"],
    css: true,
    // The drift tests deliberately mutate the pinned contract file for the
    // seconds their subprocess runs, and other API tests read that same
    // file. Parallel workers turned that window into a real race, so test
    // files run one at a time; within a file, order is unchanged.
    fileParallelism: false,
    // `src/test/setup.ts` raises Testing Library's poll window to 5000ms. Vitest's own default
    // per-test timeout is 5000ms, sitting exactly on that edge, so a test with more than one such
    // query would be cut off by Vitest rather than by the query it is waiting on — and the failure
    // would name the wrong thing. This keeps the outer bound above the inner one.
    testTimeout: 10000,
  },
})
