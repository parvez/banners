import { defaultDeps } from "../src/gitreel/deps.js";
import { handleStory } from "../src/gitreel/handler.js";

/** GET /story/NAME (also /api/story/NAME and /api/story?user=NAME) — the animated story card, or one chapter with &chapter=. */
export default {
  fetch(request: Request): Promise<Response> {
    return handleStory(request, defaultDeps());
  },
};
