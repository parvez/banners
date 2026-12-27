import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Follows vercel.json the way Vercel does: a file in public/ wins, then the
// first rewrite whose path and host match. Catches a change to one address
// that would break another before it is deployed.

interface Rewrite {
  source: string;
  destination: string;
  has?: { type: string; value: string }[];
}
const config = JSON.parse(readFileSync(resolve(process.cwd(), "vercel.json"), "utf8")) as { rewrites: Rewrite[] };

function route(host: string, path: string): string | null {
  const file = path === "/" ? "/index.html" : path;
  if (existsSync(resolve(process.cwd(), `public${file}`))) return file;
  for (const r of config.rewrites) {
    const hostOk = (r.has ?? []).every((h) => {
      if (h.type !== "host") throw new Error(`this test doesn't know "${h.type}" conditions`);
      return new RegExp(`^${h.value}$`).test(host);
    });
    const m = new RegExp(`^${r.source.replace(/:(\w+)/g, "(?<$1>[^/]+)")}$`).exec(path);
    if (hostOk && m) return r.destination.replace(/:(\w+)/g, (_, k: string) => m.groups![k]!);
  }
  return null;
}

const GITREEL = ["gitreel.banners.sh", "gitreel-app.vercel.app", "banners-git-some-branch.vercel.app"];

describe("which site each address shows", () => {
  it.each(GITREEL)("%s shows the gitreel page", (host) => {
    expect(route(host, "/")).toBe("/gitreel/index.html");
  });

  it("shields.banners.sh shows the shields page", () => {
    expect(route("shields.banners.sh", "/")).toBe("/shields/index.html");
  });

  it("www.banners.sh shows the home page", () => {
    expect(route("www.banners.sh", "/")).toBe("/home/index.html");
  });

  it("only sends people to pages that exist", () => {
    for (const r of config.rewrites.filter((r) => r.destination.endsWith(".html"))) {
      expect(existsSync(resolve(process.cwd(), `public${r.destination}`)), r.destination).toBe(true);
    }
  });

  it("has no page at the top of public/, which would replace every site's home page", () => {
    expect(existsSync(resolve(process.cwd(), "public/index.html"))).toBe(false);
  });
});

describe("the view counter", () => {
  it.each(["www.banners.sh", "shields.banners.sh", ...GITREEL])("answers on %s", (host) => {
    expect(route(host, "/views/parvez")).toBe("/api/views?user=parvez");
  });
});

describe("links people already use in their READMEs", () => {
  it.each(["www.banners.sh", ...GITREEL])("still work on %s", (host) => {
    expect(route(host, "/story/parvez")).toBe("/api/story?user=parvez");
    expect(route(host, "/stats/parvez")).toBe("/api/stats?user=parvez");
    expect(route(host, "/api/story/parvez")).toBe("/api/story?user=parvez");
    expect(route(host, "/api/stats/parvez")).toBe("/api/stats?user=parvez");
  });
});
