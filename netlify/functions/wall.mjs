import { blobStore } from "../lib/blobs.mjs";
import { handleWall } from "../lib/handlers.mjs";

// GET lists the wall, POST pins a mark; DELETE and PATCH are for the owner.
export default (request, context) => handleWall(request, {
  store: blobStore("wall"),
  ip: context.ip,
  env: process.env,
});
