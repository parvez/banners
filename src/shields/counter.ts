/** Adds to a stored number and gives back the new total. */
export type Add = (key: string, by: number) => Promise<number>;

interface Name {
  last: number | null;
  windowStart: number;
  inWindow: number;
  busy: boolean;
  waiting: { resolve: (n: number) => void; reject: (e: unknown) => void }[];
}

/**
 * Counts views with as few database commands as it can. Every command counts
 * toward the database's monthly limit, so:
 *
 * - Views of one name that arrive while an earlier one is being saved go out
 *   together as a single command. None are lost.
 * - Past `perMinute` views of one name, this instance shows the last number it
 *   saw and doesn't count until the minute is over.
 *
 * Views are never held back to be saved later: the instance can be shut down
 * at any time, and they would be gone.
 */
export function createCounter({ add, now = Date.now, perMinute = 120, maxNames = 5000 }: { add: Add; now?: () => number; perMinute?: number; maxNames?: number }) {
  const names = new Map<string, Name>();

  function entry(name: string): Name {
    let e = names.get(name);
    if (!e) {
      e = { last: null, windowStart: now(), inWindow: 0, busy: false, waiting: [] };
      names.set(name, e);
      if (names.size > maxNames) {
        for (const [k, v] of names) {
          if (v !== e && !v.busy) {
            names.delete(k);
            break;
          }
        }
      }
    }
    return e;
  }

  async function save(name: string, e: Name): Promise<void> {
    e.busy = true;
    while (e.waiting.length) {
      const batch = e.waiting;
      e.waiting = [];
      try {
        const total = await add(`views:${name}`, batch.length);
        e.last = total;
        batch.forEach((w, i) => w.resolve(total - batch.length + 1 + i));
      } catch (err) {
        batch.forEach((w) => w.reject(err));
      }
    }
    e.busy = false;
  }

  return {
    /** Counts one view and gives the total. Fails if the database does. */
    hit(name: string): Promise<number> {
      const e = entry(name);
      const t = now();
      if (t - e.windowStart >= 60_000) {
        e.windowStart = t;
        e.inWindow = 0;
      }
      if (e.inWindow >= perMinute && e.last !== null) return Promise.resolve(e.last);
      e.inWindow++;
      return new Promise((resolve, reject) => {
        e.waiting.push({ resolve, reject });
        if (!e.busy) void save(name, e);
      });
    },
    size: () => names.size,
  };
}

/** Add, using Upstash Redis over HTTPS. Error messages never contain the address or token. */
export function upstashAdd({ url, token, fetch }: { url: string; token: string; fetch: (url: string, init: RequestInit) => Promise<Response> }): Add {
  return async (key, by) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify(["INCRBY", key, by]),
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) throw new Error(`database answered ${res.status}`);
    const { result } = (await res.json()) as { result?: unknown };
    if (typeof result !== "number") throw new Error("database gave no number");
    return result;
  };
}
