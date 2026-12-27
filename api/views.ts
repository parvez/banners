import { defaultViewsDeps } from "../src/shields/deps.js";
import { handleViews } from "../src/shields/views.js";

/** GET /views/NAME (also /api/views/NAME and /api/views?user=NAME): the profile view counter badge. */
export default {
  fetch(request: Request): Promise<Response> {
    return handleViews(request, defaultViewsDeps());
  },
};
