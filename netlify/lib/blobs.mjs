import { getStore } from "@netlify/blobs";

/** A Netlify Blobs store in the shape the handlers expect. */
export const blobStore = (name) => {
  const store = getStore({ name, consistency: "strong" });
  return {
    get: (key) => store.get(key, { type: "json" }),
    set: (key, value) => store.setJSON(key, value),
    del: (key) => store.delete(key),
    keys: async (prefix) => (await store.list({ prefix })).blobs.map((blob) => blob.key),
    // Read, change and write back, starting over if another request wrote
    // the key in between. `change` returns the new value, or undefined to
    // leave the key as it is. Resolves to what was written (or undefined).
    update: async (key, change) => {
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const current = await store.getWithMetadata(key, { type: "json" });
        const next = change(current ? current.data : null);
        if (next === undefined) return undefined;
        const condition = current ? { onlyIfMatch: current.etag } : { onlyIfNew: true };
        const { modified } = await store.setJSON(key, next, condition);
        if (modified) return next;
      }
      throw new Error(`Too many writes at once to ${key}`);
    },
  };
};
