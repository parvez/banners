import { DOMParser } from "@xmldom/xmldom";
import { describe, expect, it } from "vitest";
import { parseColor, renderBadge } from "../../src/shields/badge.js";

const parse = (svg: string) => new DOMParser().parseFromString(svg, "image/svg+xml").documentElement!;

describe("renderBadge", () => {
  it("draws the label and value, and says them to screen readers", () => {
    const el = parse(renderBadge({ label: "Profile views", value: "1,234", color: "#fac151" }));
    expect(el.getAttribute("aria-label")).toBe("Profile views: 1,234");
    const texts = [...Array.from(el.getElementsByTagName("text"))].map((t) => t.textContent);
    expect(texts).toEqual(["Profile views", "1,234"]);
  });

  it("escapes text from the link", () => {
    const svg = renderBadge({ label: `<script>"&'`, value: "1", color: "#fac151" });
    expect(svg).not.toContain("<script>");
    expect(parse(svg).getAttribute("aria-label")).toBe(`<script>"&': 1`);
  });

  it("gets wider for longer text", () => {
    const width = (value: string) => Number(parse(renderBadge({ label: "Views", value, color: "#fac151" })).getAttribute("width"));
    expect(width("1,234,567")).toBeGreaterThan(width("1"));
  });

  it("uses dark text on light colors and white on dark ones", () => {
    expect(renderBadge({ label: "a", value: "b", color: "#fac151" })).toContain('fill="#1a1a1a"');
    expect(renderBadge({ label: "a", value: "b", color: "#1a3a8f" })).not.toContain('fill="#1a1a1a"');
  });
});

describe("parseColor", () => {
  it.each([["FAC151", "#fac151"], ["#fac151", "#fac151"], ["abc", "#aabbcc"], ["green", "#2ea043"], [null, "#fac151"], ["red;}", "#fac151"], ["constructor", "#fac151"]])("%s -> %s", (given, want) => {
    expect(parseColor(given)).toBe(want);
  });
});
