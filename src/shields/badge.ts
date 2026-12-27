/** Draws a small two-part badge: a grey label and a colored value. */

const DEFAULT_COLOR = "#fac151";
const NAMED = new Map([
  ["yellow", "#fac151"],
  ["green", "#2ea043"],
  ["blue", "#0969da"],
  ["red", "#cf222e"],
  ["orange", "#d9730d"],
  ["purple", "#8250df"],
  ["pink", "#d63a8f"],
  ["grey", "#6e7681"],
  ["gray", "#6e7681"],
]);

/** A color from a link: a name, or a hex code with or without #. Anything else gives the default. */
export function parseColor(given: string | null): string {
  const c = (given ?? "").trim().toLowerCase().replace(/^#/, "");
  const named = NAMED.get(c);
  if (named) return named;
  if (/^[0-9a-f]{3}$/.test(c)) return "#" + [...c].map((x) => x + x).join("");
  return /^[0-9a-f]{6}$/.test(c) ? `#${c}` : DEFAULT_COLOR;
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** About how wide text is in 11px Verdana. The SVG's textLength makes any other font fit too. */
function textWidth(s: string): number {
  let w = 0;
  for (const ch of s) {
    if (/[ijl.,:;'|! ]/.test(ch)) w += 3.7;
    else if (/[frtI()[\]-]/.test(ch)) w += 4.8;
    else if (/[mwMW@%]/.test(ch)) w += 10.2;
    else if (/[A-Z]/.test(ch)) w += 7.6;
    else if (ch.codePointAt(0)! > 0x2e7f) w += 11;
    else w += 6.9;
  }
  return Math.max(1, Math.round(w));
}

function isLight(hex: string): boolean {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
  return (r * 299 + g * 587 + b * 114) / 1000 > 150;
}

export function renderBadge({ label, value, color }: { label: string; value: string; color: string }): string {
  const lw = textWidth(label);
  const vw = textWidth(value);
  const left = lw + 12;
  const width = left + vw + 12;
  const ink = isLight(color) ? "#1a1a1a" : "#fff";
  const say = esc(`${label}: ${value}`);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20" role="img" aria-label="${say}">` +
    `<title>${say}</title>` +
    `<clipPath id="r"><rect width="${width}" height="20" rx="4"/></clipPath>` +
    `<g clip-path="url(#r)"><rect width="${left}" height="20" fill="#3d3b47"/><rect x="${left}" width="${vw + 12}" height="20" fill="${color}"/></g>` +
    `<g font-family="Verdana,DejaVu Sans,Geneva,sans-serif" font-size="11">` +
    `<text x="6" y="14" textLength="${lw}" lengthAdjust="spacingAndGlyphs" fill="#fff">${esc(label)}</text>` +
    `<text x="${left + 6}" y="14" textLength="${vw}" lengthAdjust="spacingAndGlyphs" fill="${ink}">${esc(value)}</text>` +
    `</g></svg>`
  );
}
