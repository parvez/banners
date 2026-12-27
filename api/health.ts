import { defaultDeps } from "../src/gitreel/deps.js";
import { handleHealth } from "../src/gitreel/handler.js";

/** GET /api/health — how much of the GitHub API budget is left. No secrets. */
export default {
  fetch(request: Request): Promise<Response> {
    return handleHealth(request, defaultDeps());
  },
};
