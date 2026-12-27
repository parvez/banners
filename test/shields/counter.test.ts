import { describe, expect, it, vi } from "vitest";
import { createCounter, upstashAdd, upstashRead } from "../../src/shields/counter.js";

const read = async () => 0;

/** A pretend database that answers only when told to. */
function slowDb() {
  let total = 0;
  const calls: { key: string; by: number }[] = [];
  const waiting: (() => void)[] = [];
  const add = (key: string, by: number) =>
    new Promise<number>((done) => {
      calls.push({ key, by });
      waiting.push(() => done((total += by)));
    });
  const answer = async () => {
    waiting.shift()!();
    await new Promise((r) => setTimeout(r));
  };
  return { add, calls, answer };
}

describe("createCounter", () => {
  it("counts one view with one command", async () => {
    const add = vi.fn(async () => 7);
    expect(await createCounter({ read, add, now: () => 0 }).hit("parvez")).toBe(7);
    expect(add).toHaveBeenCalledExactlyOnceWith("views:parvez", 1);
  });

  it("sends views that arrive together as one command, and gives each its own number", async () => {
    const db = slowDb();
    const c = createCounter({ read, add: db.add, now: () => 0 });
    const hits = [c.hit("a"), c.hit("a"), c.hit("a"), c.hit("a")];
    await db.answer();
    await db.answer();
    expect(await Promise.all(hits)).toEqual([1, 2, 3, 4]);
    expect(db.calls).toEqual([{ key: "views:a", by: 1 }, { key: "views:a", by: 3 }]);
  });

  it("doesn't mix up different names", async () => {
    const db = slowDb();
    const c = createCounter({ read, add: db.add, now: () => 0 });
    void c.hit("a");
    void c.hit("b");
    expect(db.calls.map((x) => x.key)).toEqual(["views:a", "views:b"]);
  });

  it("stops spending commands on a badge that is being hammered, then counts again", async () => {
    let t = 0;
    let n = 0;
    const add = vi.fn(async (_k: string, by: number) => (n += by));
    const c = createCounter({ read, add, now: () => t, perMinute: 3 });
    for (let i = 0; i < 3; i++) await c.hit("a");
    expect(await c.hit("a")).toBe(3);
    expect(add).toHaveBeenCalledTimes(3);
    t = 60_000;
    expect(await c.hit("a")).toBe(4);
  });

  it("passes on a database failure and recovers afterwards", async () => {
    const add = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValue(5);
    const c = createCounter({ read, add, now: () => 0 });
    await expect(c.hit("a")).rejects.toThrow("down");
    expect(await c.hit("a")).toBe(5);
  });

  it("peeks without counting, and reuses the number for a few seconds", async () => {
    let t = 0;
    const add = vi.fn(async () => 1);
    const read = vi.fn(async () => 41);
    const c = createCounter({ add, read, now: () => t });
    expect(await c.peek("a")).toBe(41);
    expect(await c.peek("a")).toBe(41);
    expect(read).toHaveBeenCalledExactlyOnceWith("views:a");
    t = 10_000;
    await c.peek("a");
    expect(read).toHaveBeenCalledTimes(2);
    expect(add).not.toHaveBeenCalled();
  });

  it("peeks at the newest number after a view", async () => {
    const c = createCounter({ read, add: async () => 8, now: () => 0 });
    await c.hit("a");
    expect(await c.peek("a")).toBe(8);
  });

  it("forgets old names, so memory can't grow without end", async () => {
    const c = createCounter({ read, add: async () => 1, now: () => 0, maxNames: 10 });
    for (let i = 0; i < 50; i++) await c.hit(`n${i}`);
    expect(c.size()).toBeLessThanOrEqual(10);
  });
});

describe("upstashAdd", () => {
  it("asks for INCRBY with the token in a header", async () => {
    const fetch = vi.fn(async () => Response.json({ result: 12 }));
    expect(await upstashAdd({ url: "https://db.example", token: "t0k", fetch })("views:a", 2)).toBe(12);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://db.example");
    expect(init.body).toBe('["INCRBY","views:a",2]');
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer t0k");
  });

  it.each([
    ["an error status", () => new Response('{"error":"max requests limit exceeded"}', { status: 400 })],
    ["an answer that isn't a number", () => Response.json({ result: "x" })],
  ])("fails on %s without putting the token in the message", async (_name, reply) => {
    const add = upstashAdd({ url: "https://db.example", token: "t0k", fetch: async () => reply() });
    await expect(add("views:a", 1)).rejects.toThrow(/^database/);
    await expect(add("views:a", 1)).rejects.not.toThrow(/t0k/);
  });
});

describe("upstashRead", () => {
  const reader = (result: unknown) => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ result }));
    return { fetch, read: upstashRead({ url: "https://db.example", token: "t0k", fetch }) };
  };

  it("asks for GET and turns the text into a number", async () => {
    const { fetch, read } = reader("12");
    expect(await read("views:a")).toBe(12);
    expect(fetch.mock.calls[0]![1].body).toBe('["GET","views:a"]');
  });

  it("gives 0 for a name that was never counted", async () => expect(await reader(null).read("views:a")).toBe(0));

  it("fails on an answer that isn't a number", async () => {
    await expect(reader("x").read("views:a")).rejects.toThrow(/^database/);
  });
});
