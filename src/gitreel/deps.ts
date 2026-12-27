import { getCache } from "@vercel/functions";
import { namesFromEnv } from "../shared/login.js";
import type { KV } from "./cache.js";
import type { Deps } from "./handler.js";

/** Production wiring: environment variables, global fetch and the Vercel Runtime Cache. */
export function defaultDeps(): Deps {
  const cache = getCache({ namespace: "gitreel" });
  const kv: KV = {
    get: (key) => cache.get(key),
    set: (key, value, { ttl }) => cache.set(key, value, { ttl, name: key.split(":")[0] }),
  };
  return {
    token: process.env.GITHUB_TOKEN || undefined,
    fetch: globalThis.fetch.bind(globalThis),
    kv,
    now: () => new Date(),
    allowedUsers: namesFromEnv(process.env.ALLOWED_USERS),
  };
}
