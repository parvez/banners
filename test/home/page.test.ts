// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";

const parsed = new DOMParser().parseFromString(readFileSync(resolve(process.cwd(), "public/home/index.html"), "utf8"), "text/html");
const script = parsed.querySelector("script")!;
script.remove();

const get = (id: string) => document.getElementById(id)! as HTMLInputElement & HTMLImageElement;
function show(name: string) {
  get("user").value = name;
  get("form").dispatchEvent(new Event("submit", { cancelable: true }));
}

beforeEach(() => {
  document.body.innerHTML = parsed.body.innerHTML;
  new Function(script.textContent!)();
});

describe("home page", () => {
  it("only shows sample badges, so visits add no views", () => {
    const badges = [...document.querySelectorAll("img")].map((i) => i.getAttribute("src")!).filter((s) => s.startsWith("/views/"));
    expect(badges.length).toBeGreaterThan(0);
    for (const src of badges) expect(src).toContain("sample=1");
  });

  it("shows a visitor's own view count, without adding a view", () => {
    show("@octocat");
    expect(get("badge").getAttribute("src")).toBe("/views/octocat?peek=1");
    expect(get("badge").alt).toBe("octocat's profile view count");
    show("parvez");
    expect(get("badge").getAttribute("src")).toBe("/views/parvez?peek=1");
  });

  it("keeps the badge when the name isn't valid", () => {
    show("not a name");
    expect(get("badge").getAttribute("src")).toBe("/views/parvez?sample=1");
  });

  it("links to every product", () => {
    const links = [...document.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(links).toContain("https://gitreel.banners.sh");
    expect(links).toContain("https://shields.banners.sh");
  });

  it("shows a visitor's own story, and says it can take a while", () => {
    show("@octocat");
    expect(get("card").getAttribute("src")).toBe("/story/octocat");
    expect(get("who").textContent).toBe("octocat");
    expect(get("note").textContent).toMatch(/@octocat/);
    get("card").dispatchEvent(new Event("load"));
    expect(get("note").textContent).toBe("");
    expect(get("card").classList.contains("loading")).toBe(false);
  });

  it("keeps the card when the name isn't valid", () => {
    show("not a name");
    expect(get("card").getAttribute("src")).toBe("/story/parvez");
    expect(get("note").textContent).toMatch(/valid/);
  });

  it("says so when the story can't load", () => {
    show("octocat");
    get("card").dispatchEvent(new Event("error"));
    expect(get("note").textContent).toMatch(/Try again/);
  });

  it("doesn't get stuck when the same name is asked for twice", () => {
    show("parvez");
    expect(get("card").classList.contains("loading")).toBe(false);
    expect(get("note").textContent).toBe("");
  });
});
