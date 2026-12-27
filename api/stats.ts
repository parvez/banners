import { defaultDeps } from "../src/gitreel/deps.js";
import { handleStats } from "../src/gitreel/handler.js";

/** GET /stats/NAME (also /api/stats/NAME and /api/stats?user=NAME) — the facts behind the cards, as JSON. */
export default {
  fetch(request: Request): Promise<Response> {
    return handleStats(request, defaultDeps());
  },
};
