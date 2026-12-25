/*
 * Request handlers for the wall and the visitor counter. They take a Web
 * Request and a small key-value `store`, so the same code runs in the
 * Netlify functions (backed by Netlify Blobs) and in the Vite dev server
 * (backed by memory).
 *
 * Store keys:
 *   wall    mark/<id>      a mark on the wall (ids sort newest first)
 *           pending/<id>   a mark waiting for approval (WALL_REVIEW=on)
 *           rate/<who>     recent posting times for one visitor
 *   visits  count          visitors so far
 *
 * <who> is a salted hash of the visitor's IP address, never the address.
 * The visitor counter keeps nothing per visitor: each browser holds its own
 * number in a cookie the function sets, which is how a returning visitor is
 * told apart from a new one. (seen/<who> keys in `visits` are left over from
 * an older version and can be deleted.)
 *
 * Environment:
 *   WALL_ADMIN_TOKEN  enables removing and approving marks (Bearer token)
 *   WALL_REVIEW       "on" holds new marks until they're approved
 *   WALL_SALT         salt for the IP hash behind the wall's rate limit
 */
import { createHash, timingSafeEqual } from "node:crypto";
import { checkMark } from "../../shared/wall.js";

const PAGE = 48;
const RATE_WINDOW = 60 * 60 * 1000;
const RATE_MAX = 3;
const BODY_MAX = 8 * 1024;
const ID_RE = /^[0-9a-z]{15}$/;

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
});

const visitorKey = (ip, env) => createHash("sha256")
  .update(`${env.WALL_SALT || "atul-wall"}:${ip || "unknown"}`)
  .digest("hex")
  .slice(0, 32);

const isAdmin = (request, env) => {
  const token = env.WALL_ADMIN_TOKEN;
  if (!token) return false;
  const given = Buffer.from((request.headers.get("authorization") || "").replace(/^Bearer\s+/i, ""));
  const expected = Buffer.from(token);
  return given.length === expected.length && timingSafeEqual(given, expected);
};

// Newest first when sorted: the time part counts down.
const newId = () => (Number.MAX_SAFE_INTEGER - Date.now()).toString(36).padStart(11, "0")
  + Math.random().toString(36).slice(2, 6).padEnd(4, "0");

const readJson = async (request) => {
  const text = await request.text();
  if (text.length > BODY_MAX) return null;
  try {
    const body = JSON.parse(text);
    return body && typeof body === "object" ? body : null;
  } catch {
    return null;
  }
};

const publicMark = ({ id, name, note, dots, at }) => ({ id, name, note, dots, at });

const listMarks = async (store, prefix, cursor) => {
  const keys = (await store.keys(prefix)).sort();
  const rest = cursor ? keys.filter((key) => key > prefix + cursor) : keys;
  const page = rest.slice(0, PAGE);
  const marks = (await Promise.all(page.map((key) => store.get(key)))).filter(Boolean).map(publicMark);
  const next = rest.length > PAGE ? page[page.length - 1].slice(prefix.length) : null;
  return { marks, next, total: keys.length };
};

const guard = (handler) => async (request, options) => {
  try {
    return await handler(request, options);
  } catch (error) {
    console.error(error);
    return json({ error: "server_error" }, 500);
  }
};

export const handleWall = guard(async (request, { store, ip, env = {} }) => {
  const url = new URL(request.url);
  const review = env.WALL_REVIEW === "on";

  if (request.method === "GET") {
    // Where a browser's own marks stand: on the wall, waiting, or gone
    // (removed or turned down), so the page can stop showing gone ones.
    if (url.searchParams.has("status")) {
      const ids = [...new Set((url.searchParams.get("status") || "").split(","))]
        .filter((id) => ID_RE.test(id))
        .slice(0, 12);
      const entries = await Promise.all(ids.map(async (id) => {
        if (await store.get(`mark/${id}`)) return [id, "live"];
        if (await store.get(`pending/${id}`)) return [id, "pending"];
        return [id, "gone"];
      }));
      return json({ status: Object.fromEntries(entries) });
    }
    if (url.searchParams.get("view") === "pending") {
      if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
      return json(await listMarks(store, "pending/", url.searchParams.get("cursor")));
    }
    const result = await listMarks(store, "mark/", url.searchParams.get("cursor"));
    // A short shared cache keeps a busy wall cheap; new marks show up locally at once.
    return json({ ...result, review }, 200, {
      "cache-control": "public, max-age=0, must-revalidate",
      "netlify-cdn-cache-control": "public, s-maxage=15, stale-while-revalidate=60",
    });
  }

  if (request.method === "POST") {
    const body = await readJson(request);
    if (!body) return json({ error: "bad_request" }, 400);
    // A field people never see: anything that fills it in is a bot. Say yes, keep nothing.
    if (body.website) {
      const { value } = checkMark(body);
      return json({ mark: { id: newId(), ...value, at: new Date().toISOString() }, pending: review }, 201);
    }
    const { ok, errors, value } = checkMark(body);
    if (!ok) return json({ error: "invalid", errors }, 422);

    const who = visitorKey(ip, env);
    const now = Date.now();
    // Taking a slot and checking the limit happen in one write, so posts
    // sent at the same moment can't all slip under it.
    let minutes = 0;
    const slots = await store.update(`rate/${who}`, (list) => {
      const recent = (Array.isArray(list) ? list : []).filter((t) => now - t < RATE_WINDOW);
      if (recent.length >= RATE_MAX) {
        minutes = Math.max(1, Math.ceil((RATE_WINDOW - (now - recent[0])) / 60000));
        return undefined;
      }
      return [...recent, now];
    });
    if (!slots) return json({ error: "rate_limited", minutes }, 429, { "retry-after": String(minutes * 60) });
    const mark = { id: newId(), ...value, at: new Date(now).toISOString(), by: who };
    await store.set(`${review ? "pending" : "mark"}/${mark.id}`, mark);
    return json({ mark: publicMark(mark), pending: review }, 201);
  }

  if (request.method === "DELETE" || request.method === "PATCH") {
    if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
    const id = url.searchParams.get("id") || "";
    if (!ID_RE.test(id)) return json({ error: "bad_request" }, 400);
    if (request.method === "DELETE") {
      await store.del(`mark/${id}`);
      await store.del(`pending/${id}`);
      return json({ ok: true });
    }
    const mark = await store.get(`pending/${id}`);
    if (!mark) return json({ error: "not_found" }, 404);
    await store.set(`mark/${id}`, mark);
    await store.del(`pending/${id}`);
    return json({ ok: true, mark: publicMark(mark) });
  }

  return json({ error: "method_not_allowed" }, 405, { allow: "GET, POST, PATCH, DELETE" });
});

const VISITOR_COOKIE = "visitor";
const YEAR_S = 60 * 60 * 24 * 365;
// Crawlers, link previews and test browsers see the count but don't add to it.
const BOT_RE = /bot|crawl|spider|slurp|preview|externalhit|headless|lighthouse|pagespeed|python|curl|wget|httpclient/i;

const readCookie = (request, name) => {
  for (const part of (request.headers.get("cookie") || "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
};

const visitorCookie = (request, number) => {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${VISITOR_COOKIE}=${number}; Path=/; Max-Age=${YEAR_S}; HttpOnly; SameSite=Lax${secure}`;
};

/**
 * POST on every page load: { number, count }. A new visitor is counted and
 * gets their number in a cookie; a returning one (the cookie comes back) is
 * not counted again, however often they reload or whatever network they're on.
 */
export const handleVisits = guard(async (request, { store }) => {
  if (request.method === "GET") return json({ count: Number(await store.get("count")) || 0 });
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405, { allow: "GET, POST" });

  const count = Number(await store.get("count")) || 0;
  const valid = (n) => Number.isInteger(n) && n > 0 && n <= count;

  const known = Number(readCookie(request, VISITOR_COOKIE));
  if (valid(known)) return json({ number: known, count });

  // Visitors from before the cookie bring the number their browser saved, once.
  const body = (await readJson(request)) || {};
  const legacy = Number(body.legacy);
  if (valid(legacy)) return json({ number: legacy, count }, 200, { "set-cookie": visitorCookie(request, legacy) });

  if (BOT_RE.test(request.headers.get("user-agent") || "")) return json({ number: null, count });

  // One atomic step, so two visitors arriving together never share a number.
  const number = await store.update("count", (current) => (Number(current) || 0) + 1);
  return json({ number, count: number }, 200, { "set-cookie": visitorCookie(request, number) });
});

/** An in-memory store with the same shape, for local development. */
export const memoryStore = () => {
  const data = new Map();
  return {
    get: async (key) => (data.has(key) ? structuredClone(data.get(key)) : null),
    set: async (key, value) => { data.set(key, structuredClone(value)); },
    del: async (key) => { data.delete(key); },
    keys: async (prefix = "") => [...data.keys()].filter((key) => key.startsWith(prefix)),
    update: async (key, change) => {
      const next = change(data.has(key) ? structuredClone(data.get(key)) : null);
      if (next !== undefined) data.set(key, structuredClone(next));
      return next;
    },
  };
};
