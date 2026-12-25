/*
 * Talks to the wall and visitor-counter functions (netlify/functions).
 * During `npm run dev` the Vite config serves the same endpoints.
 */
import { useEffect, useState } from "react";

const WALL = "/.netlify/functions/wall";
const VISITS = "/.netlify/functions/visits";

const storage = {
  get(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage is off: nothing to keep */ }
  },
  remove(key) {
    try { localStorage.removeItem(key); } catch { /* storage is off */ }
  },
};

export class ApiError extends Error {
  constructor(status, data) {
    super(data?.error || `Request failed (${status})`);
    this.status = status;
    this.data = data;
  }
}

const call = async (url, { token, ...options } = {}) => {
  const headers = { "content-type": "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(url, { ...options, headers });
  let data = null;
  try { data = await res.json(); } catch { /* not JSON: the functions aren't deployed here */ }
  if (!res.ok || !data) throw new ApiError(res.status, data);
  return data;
};

/* ── Visitors ─────────────────────────────────────────────── */

let visit;
const LEGACY = "visitor-no"; // where older versions kept the number

/**
 * How many people have visited, asked fresh once per page load:
 * { count, number }, where number is this visitor's own (null for crawlers).
 * The server counts a new visitor once and knows a returning one by a cookie
 * it sets, so reloading or coming back never counts twice. Nothing about the
 * count is kept in the browser. Resolves to null when it can't be reached.
 */
export const visitorCount = () => {
  visit ||= (async () => {
    const legacy = Number(storage.get(LEGACY)) || undefined;
    const data = await call(VISITS, { method: "POST", body: JSON.stringify({ legacy }) });
    storage.remove(LEGACY);
    return data.count > 0 ? { count: data.count, number: data.number || null } : null;
  })().catch(() => null);
  return visit;
};

/** { count, done }: visitors so far, once it's known (null if it can't be). */
export const useVisitorCount = () => {
  const [state, setState] = useState({ count: null, done: false });
  useEffect(() => {
    let live = true;
    visitorCount().then((data) => { if (live) setState({ count: data?.count ?? null, done: true }); });
    return () => { live = false; };
  }, []);
  return state;
};

/* ── The wall ─────────────────────────────────────────────── */

export const fetchMarks = (cursor) => call(`${WALL}${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`);

export const fetchPending = (token) => call(`${WALL}?view=pending&t=${Date.now()}`, { token });

export const pinMark = (mark) => call(WALL, { method: "POST", body: JSON.stringify(mark) });

export const removeMark = (id, token) => call(`${WALL}?id=${id}`, { method: "DELETE", token });

export const approveMark = (id, token) => call(`${WALL}?id=${id}`, { method: "PATCH", token });

/* Marks this browser pinned, so they can be labelled "Yours" (and shown to
   their author while they wait for approval). Kept for 30 days. */
const MINE = "wall-mine";
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;

export const myMarks = () => (storage.get(MINE) || [])
  .filter((mark) => mark?.id && Date.now() - Date.parse(mark.at) < KEEP_MS);

export const rememberMine = (mark, pending) => {
  storage.set(MINE, [{ ...mark, pending }, ...myMarks().filter((m) => m.id !== mark.id)].slice(0, 6));
};

/* A removed mark must not come back from this browser's own copy. */
export const forgetMine = (id) => {
  storage.set(MINE, myMarks().filter((m) => m.id !== id));
};

/**
 * Asks the wall where this browser's marks stand, then forgets the ones that
 * are gone (removed, or turned down while waiting) and marks approved ones as
 * live. Resolves to the updated list.
 */
export const syncMine = async () => {
  const ids = myMarks().map((m) => m.id);
  if (!ids.length) return [];
  const { status = {} } = await call(`${WALL}?status=${ids.join(",")}`);
  // Read again: a mark pinned while the check was out must not be lost.
  const kept = myMarks()
    .filter((m) => status[m.id] !== "gone")
    .map((m) => (status[m.id] === "live" ? { ...m, pending: false } : m));
  storage.set(MINE, kept);
  return kept;
};

/* A drawing in progress survives closing the board or leaving the page. */
const DRAFT = "wall-draft";
export const loadDraft = () => storage.get(DRAFT);
export const saveDraft = (draft) => storage.set(DRAFT, draft);
export const clearDraft = () => storage.remove(DRAFT);

/* The owner's token for removing and approving marks, for this tab only. */
export const adminToken = {
  get() {
    try { return sessionStorage.getItem("wall-admin") || ""; } catch { return ""; }
  },
  set(token) {
    try {
      if (token) sessionStorage.setItem("wall-admin", token);
      else sessionStorage.removeItem("wall-admin");
    } catch { /* storage is off */ }
  },
};
