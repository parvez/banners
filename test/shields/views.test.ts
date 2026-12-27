import { describe, expect, it, vi } from "vitest";
import { handleViews, type ViewsDeps } from "../../src/shields/views.js";

function setup(over: Partial<ViewsDeps> = {}) {
  const hit = vi.fn(async (_name: string) => 1234);
  const peek = vi.fn(async (_name: string) => 56);
  const deps: ViewsDeps = { counter: { hit, peek }, allowedUsers: null, ...over };
  const get = async (path: string, method = "GET") => {
    const res = await handleViews(new Request(`https://shields.banners.sh${path}`, { method }), deps);
    const text = await res.text();
    return { res, text, label: /aria-label="([^"]*)"/.exec(text)?.[1] };
  };
  return { hit, peek, get };
}

describe("GET /views/NAME", () => {
  it("counts the view and shows the number", async () => {
    const { hit, get } = setup();
    const { res, label } = await get("/views/parvez?color=FAC151");
    expect(label).toBe("Profile views: 1,234");
    expect(res.headers.get("content-type")).toMatch(/^image\/svg\+xml/);
    expect(hit).toHaveBeenCalledExactlyOnceWith("parvez");
  });

  it("is never cached, or views would be missed", async () => {
    const { res } = await setup().get("/views/parvez");
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(res.headers.get("cache-control")).toContain("max-age=0");
  });

  it("works however Vercel passes the name, and ignores its case", async () => {
    const { hit, get } = setup();
    await get("/api/views?user=Parvez");
    await get("/api/views/PARVEZ");
    expect(hit.mock.calls).toEqual([["parvez"], ["parvez"]]);
  });

  it("adds base, and ignores one that makes no sense", async () => {
    const { get } = setup();
    expect((await get("/views/parvez?base=1000")).label).toBe("Profile views: 2,234");
    for (const bad of ["-5", "1.5", "abc", "99999999999999999999"]) {
      expect((await get(`/views/parvez?base=${bad}`)).label).toBe("Profile views: 1,234");
    }
  });

  it("uses a custom label and cuts a very long one", async () => {
    const { get } = setup();
    expect((await get("/views/parvez?label=Visitors")).label).toBe("Visitors: 1,234");
    expect((await get(`/views/parvez?label=${"x".repeat(500)}`)).label!.length).toBeLessThan(60);
  });
});

describe("requests that must not count", () => {
  it("samples", async () => {
    const { hit, get } = setup();
    expect((await get("/views/parvez?sample=1&base=5")).label).toBe("Profile views: 1,239");
    expect(hit).not.toHaveBeenCalled();
  });

  it("peeks, which show the real number", async () => {
    const { hit, peek, get } = setup();
    expect((await get("/views/Parvez?peek=1&base=5")).label).toBe("Profile views: 61");
    expect(peek).toHaveBeenCalledExactlyOnceWith("parvez");
    expect(hit).not.toHaveBeenCalled();
  });

  it("anything but GET", async () => {
    const { hit, get } = setup();
    expect((await get("/views/parvez", "HEAD")).res.status).toBe(200);
    expect((await get("/views/parvez", "POST")).res.status).toBe(405);
    expect(hit).not.toHaveBeenCalled();
  });

  it("names GitHub wouldn't allow", async () => {
    const { hit, get } = setup();
    for (const p of ["/views/-bad-", "/views/a%20b", "/views/%E0%A4%A", "/api/views"]) {
      expect((await get(p)).label).toBe("Profile views: invalid name");
    }
    expect(hit).not.toHaveBeenCalled();
  });

  it("people left out by the allowed-names setting", async () => {
    const { hit, get } = setup({ allowedUsers: ["parvez"] });
    expect((await get("/views/someone")).label).toBe("Profile views: not available");
    expect((await get("/views/Parvez")).label).toBe("Profile views: 1,234");
    expect(hit).toHaveBeenCalledTimes(1);
  });
});

describe("when the database can't be used", () => {
  it("shows a dash if there isn't one, as on previews and other people's copies", async () => {
    const { res, label } = await setup({ counter: null }).get("/views/parvez?base=1000");
    expect(res.status).toBe(200);
    expect(label).toBe("Profile views: –");
  });

  it("shows a dash if it fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const hit = vi.fn().mockRejectedValue(new Error("down"));
    const { res, label } = await setup({ counter: { hit, peek: hit } }).get("/views/parvez");
    expect(res.status).toBe(200);
    expect(label).toBe("Profile views: –");
    log.mockRestore();
  });
});
