import { createApp } from "../../src/app";

describe("health endpoint", () => {
  it("registers the health route", () => {
    const app = createApp();
    const stack = app._router.stack as Array<{ route?: { path: string; methods: Record<string, boolean> } }>;
    const healthRoute = stack.find((layer) => layer.route?.path === "/health");

    expect(healthRoute?.route?.methods.get).toBe(true);
  });
});
