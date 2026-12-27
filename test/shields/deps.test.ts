import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllEnvs());

async function counterFor(env: Record<string, string>) {
  for (const k of ["KV_REST_API_URL", "KV_REST_API_TOKEN", "VERCEL_ENV", "SHIELDS_USERS"]) vi.stubEnv(k, env[k] ?? "");
  return (await import("../../src/shields/deps.js")).defaultViewsDeps().counter;
}
const KEYS = { KV_REST_API_URL: "https://db.example", KV_REST_API_TOKEN: "t0k" };

describe("defaultViewsDeps", () => {
  it("counts in production", async () => expect(await counterFor({ ...KEYS, VERCEL_ENV: "production" })).not.toBeNull());
  it("never counts on previews, even with the keys", async () => expect(await counterFor({ ...KEYS, VERCEL_ENV: "preview" })).toBeNull());
  it("doesn't count without a database", async () => expect(await counterFor({ VERCEL_ENV: "production" })).toBeNull());
});
