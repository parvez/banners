import { isValidLogin } from "../shared/login.js";
import { parseColor, renderBadge } from "./badge.js";

export interface ViewsDeps {
  /** null when there is no database: the badge shows a dash. */
  counter: { hit(name: string): Promise<number>; peek(name: string): Promise<number> } | null;
  /** When set, only these logins (lower-case) are counted. */
  allowedUsers: string[] | null;
}

const SAMPLE = 1234;
const MAX_LABEL = 40;
const DASH = "–";

function nameFrom(url: URL): string {
  const m = /^\/(?:api\/)?views\/([^/]+)\/?$/.exec(url.pathname);
  if (!m) return (url.searchParams.get("user") ?? "").trim();
  try {
    return decodeURIComponent(m[1]!).trim();
  } catch {
    return "";
  }
}

function baseFrom(given: string | null): number {
  return given && /^\d{1,12}$/.test(given) ? Number(given) : 0;
}

function labelFrom(given: string | null): string {
  // Control characters aren't allowed in SVG.
  const label = (given ?? "").replace(/[\u0000-\u001f\u007f\ufffe\uffff]/g, "").trim();
  return [...label].slice(0, MAX_LABEL).join("") || "Profile views";
}

/** GET /views/NAME: counts one view of NAME's profile and shows the total. With peek=1, only shows it. */
export async function handleViews(req: Request, deps: ViewsDeps): Promise<Response> {
  const headers = {
    "content-type": "image/svg+xml; charset=utf-8",
    // GitHub shows README images through its own cache, which obeys this.
    "cache-control": "no-cache, no-store, must-revalidate, max-age=0",
    "x-content-type-options": "nosniff",
    "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'",
  };
  if (req.method === "HEAD") return new Response(null, { headers });
  if (req.method !== "GET") return new Response("Use GET.", { status: 405, headers: { allow: "GET, HEAD" } });

  const url = new URL(req.url);
  const q = url.searchParams;
  const name = nameFrom(url);
  const base = baseFrom(q.get("base"));
  const badge = (value: string) => new Response(renderBadge({ label: labelFrom(q.get("label")), value, color: parseColor(q.get("color")) }), { headers });
  const number = (n: number) => badge((base + n).toLocaleString("en-US"));

  if (!isValidLogin(name)) return badge("invalid name");
  if (q.get("sample") === "1") return number(SAMPLE);
  if (deps.allowedUsers && !deps.allowedUsers.includes(name.toLowerCase())) return badge("not available");
  if (!deps.counter) return badge(DASH);
  try {
    const login = name.toLowerCase();
    return number(await (q.get("peek") === "1" ? deps.counter.peek(login) : deps.counter.hit(login)));
  } catch (e) {
    console.error("shields: count not available:", (e as Error)?.name, (e as Error)?.message);
    return badge(DASH);
  }
}
