import { blobStore } from "../lib/blobs.mjs";
import { handleVisits } from "../lib/handlers.mjs";

// POST counts a new visitor (once each) and returns their number.
export default (request, context) => handleVisits(request, {
  store: blobStore("visits"),
  ip: context.ip,
  env: process.env,
});
