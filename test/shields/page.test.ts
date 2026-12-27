// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const parsed = new DOMParser().parseFromString(readFileSync(resolve(process.cwd(), "public/shields/index.html"), "utf8"), "text/html");
const script = parsed.querySelector("script")!;
script.remove();

const get = (id: string) => document.getElementById(id)! as HTMLInputElement & HTMLImageElement;
function type(id: string, value: string) {
  get(id).value = value;
  get(id).dispatchEvent(new Event("input", { bubbles: true }));
  vi.advanceTimersByTime(700);
}

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = parsed.body.innerHTML;
  new Function(script.textContent!)();
});
afterEach(() => vi.useRealTimers());

describe("badge builder", () => {
  it("starts with a plain link", () => {
    expect(get("snippet").textContent).toBe("![Profile views](https://shields.banners.sh/views/YOUR-NAME)");
  });

  it("puts only what changed in the link", () => {
    type("user", "@parvez");
    type("color", "#1a3a8f");
    type("label", "Seen (total)");
    type("base", "1,200");
    expect(get("snippet").textContent).toBe("![Profile views](https://shields.banners.sh/views/parvez?color=1a3a8f&label=Seen%20%28total%29&base=1200)");
  });

  it("previews a sample, then the visitor's own count, without adding views", () => {
    expect(get("preview").getAttribute("src")).toContain("sample=1");
    type("user", "@octocat");
    expect(get("preview").getAttribute("src")).toBe("/views/octocat?peek=1");
    expect(get("who").textContent).toBe("octocat");
    expect(get("about").textContent).toContain("@octocat's count");
    type("base", "1200");
    expect(get("preview").getAttribute("src")).toBe("/views/octocat?base=1200&peek=1");
    expect(get("snippet").textContent).not.toMatch(/sample|peek/);
    type("user", "");
    expect(get("preview").getAttribute("src")).toContain("sample=1");
    expect(get("who").textContent).toBe("YOUR-NAME");
  });

  it("explains a wrong name or number and keeps the last good link", () => {
    type("user", "parvez");
    type("user", "not a name");
    expect(get("error").hidden).toBe(false);
    expect(get("snippet").textContent).toContain("/views/parvez)");
    type("user", "parvez");
    type("base", "lots");
    expect(get("error").textContent).toMatch(/whole number/);
  });
});
