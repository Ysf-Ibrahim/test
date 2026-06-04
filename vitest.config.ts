import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    include: ["tests/**/*.test.ts"],
    clearMocks: true,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/innovdocs_test?schema=public",
      JWT_SECRET: "test-secret-with-at-least-sixteen-chars",
      DOC_STORAGE_DIR: "storage/generated"
    }
  }
});
