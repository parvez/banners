import { namesFromEnv } from "../shared/login.js";
import { createCounter, upstashAdd, upstashRead } from "./counter.js";
import type { ViewsDeps } from "./views.js";

let deps: ViewsDeps | null = null;

/** Production wiring. Kept between requests, so views that arrive together can share a command. */
export function defaultViewsDeps(): ViewsDeps {
  if (deps) return deps;
  const { KV_REST_API_URL: url, KV_REST_API_TOKEN: token, VERCEL_ENV, SHIELDS_USERS } = process.env;
  // Previews must never change the real numbers, even if someone gives them the keys.
  const live = url && token && VERCEL_ENV !== "preview" && VERCEL_ENV !== "development";
  const db = live ? { url, token, fetch: (u: string, init: RequestInit) => fetch(u, init) } : null;
  deps = {
    counter: db ? createCounter({ add: upstashAdd(db), read: upstashRead(db) }) : null,
    allowedUsers: namesFromEnv(SHIELDS_USERS),
  };
  return deps;
}
