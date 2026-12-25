import { blobStore } from "../lib/blobs.mjs";
import { handleVisits } from "../lib/handlers.mjs";

// POST on each page load: counts a new visitor once, returns { number, count }.
export default (request) => handleVisits(request, { store: blobStore("visits") });
