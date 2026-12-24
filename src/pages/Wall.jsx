import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FiCheck, FiLock, FiTrash2 } from "react-icons/fi";
import { LuPencil } from "react-icons/lu";
import { useSearchParams } from "react-router-dom";
import { GRID } from "../../shared/wall";
import { Hang } from "../components/ui/bits";
import DotBoard from "../components/wall/DotBoard";
import Sketchpad from "../components/wall/Sketchpad";
import { VisitorNumber } from "../components/wall/Visitors";
import { usePageTitle, useReveal } from "../lib/hooks";
import {
  adminToken, approveMark, fetchMarks, fetchPending, forgetMine, myMarks, removeMark, rememberMine, syncMine,
} from "../lib/wallApi";

const RECENT_MS = 10 * 60 * 1000;

const formatDay = (iso) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString("en", { month: "short", day: "numeric", year: sameYear ? undefined : "numeric" });
};

const MarkCard = ({ mark, mine, pending, fresh, admin, onRemove, onApprove, delay }) => (
  <li className={`mark-card${fresh ? " is-fresh" : ""}`} data-board data-reveal data-reveal-delay={delay}>
    <div className="mark-board">
      <DotBoard dots={mark.dots} label={`Drawing by ${mark.name}`} />
    </div>
    <div className="mark-meta">
      <p className="mark-name">
        <span>{mark.name}</span>
        {mine && <span className="mark-tag">{pending ? "Waiting for approval" : "Yours"}</span>}
      </p>
      {mark.note && <p className="mark-note">{mark.note}</p>}
      <time className="mark-date" dateTime={mark.at}>{formatDay(mark.at)}</time>
    </div>
    {admin && (
      <div className="mark-admin">
        {onApprove && (
          <button type="button" className="pill" onClick={() => onApprove(mark)}>
            <FiCheck aria-hidden="true" /> Approve
          </button>
        )}
        <button type="button" className="pill" onClick={() => onRemove(mark)}>
          <FiTrash2 aria-hidden="true" /> Remove
        </button>
      </div>
    )}
  </li>
);

/** The owner's controls, shown at /wall?admin. */
const OwnerBar = ({ token, onToken, pendingCount }) => {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (token) {
    return (
      <div className="owner-bar" role="region" aria-label="Owner controls">
        <p><FiLock aria-hidden="true" /> Owner mode. {pendingCount ? `${pendingCount} waiting for approval.` : "Nothing waiting for approval."}</p>
        <button type="button" className="pill" onClick={() => onToken("")}>Lock</button>
      </div>
    );
  }

  const unlock = async (event) => {
    event.preventDefault();
    if (!value.trim()) {
      setError("Enter the token you set as WALL_ADMIN_TOKEN.");
      return;
    }
    setBusy(true);
    try {
      await fetchPending(value.trim());
      onToken(value.trim());
    } catch {
      setError("That token didn’t work. Check it against WALL_ADMIN_TOKEN and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="owner-bar" onSubmit={unlock} noValidate>
      <div className={`field ${error ? "has-error" : ""}`}>
        <label htmlFor="owner-token">Owner token</label>
        <input
          id="owner-token"
          type="password"
          autoComplete="off"
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "owner-token-error" : undefined}
          onChange={(event) => { setValue(event.target.value); setError(""); }}
        />
        {error && <p id="owner-token-error" className="field-error">{error}</p>}
      </div>
      <button type="submit" className="button" aria-disabled={busy || undefined}>
        <FiLock aria-hidden="true" /> {busy ? "Checking…" : "Unlock"}
      </button>
    </form>
  );
};

const SkeletonGrid = () => (
  <ul className="wall-grid" aria-hidden="true">
    {Array.from({ length: 8 }, (_, k) => (
      <li key={k} className="mark-card is-skeleton">
        <div className="mark-board" />
        <div className="mark-meta"><span /><span /></div>
      </li>
    ))}
  </ul>
);

/**
 * The wall: a guestbook of 32 × 32 light boards. Visitors draw on one, sign
 * it and pin it here (see components/wall and netlify/functions/wall.mjs).
 */
const Wall = () => {
  usePageTitle("Wall");
  useReveal();
  const [params] = useSearchParams();
  const ownerMode = params.has("admin");

  const [marks, setMarks] = useState([]);
  const [next, setNext] = useState(null);
  const [state, setState] = useState("loading");
  const [slow, setSlow] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState("");
  const [drawing, setDrawing] = useState(false);
  const [notice, setNotice] = useState("");
  const [mine, setMine] = useState(() => myMarks());
  const [fresh, setFresh] = useState(null);
  const [token, setToken] = useState(() => (ownerMode ? adminToken.get() : ""));
  const [pending, setPending] = useState([]);
  const gridRef = useRef(null);

  const load = useCallback(async () => {
    setState("loading");
    try {
      const data = await fetchMarks();
      setMarks(data.marks);
      setNext(data.next);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Drop this browser's marks that were removed or turned down meanwhile.
  useEffect(() => {
    let live = true;
    syncMine()
      .then(() => { if (live) setMine(myMarks()); })
      .catch(() => { /* keep what we have; the next visit checks again */ });
    return () => { live = false; };
  }, []);

  // A skeleton only if the wall takes a moment; quick loads skip the flash.
  useEffect(() => {
    if (state !== "loading") return undefined;
    setSlow(false);
    const id = setTimeout(() => setSlow(true), 300);
    return () => clearTimeout(id);
  }, [state]);

  useEffect(() => {
    if (!token) {
      setPending([]);
      return;
    }
    fetchPending(token)
      .then((data) => setPending(data.marks))
      .catch(() => { setToken(""); adminToken.set(""); });
  }, [token]);

  const setOwnerToken = (value) => {
    adminToken.set(value);
    setToken(value);
  };

  const loadMore = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    setMoreError("");
    try {
      const data = await fetchMarks(next);
      setMarks((list) => [...list, ...data.marks.filter((m) => !list.some((x) => x.id === m.id))]);
      setNext(data.next);
    } catch {
      setMoreError("Older marks didn’t load. Try again in a moment.");
    } finally {
      setLoadingMore(false);
    }
  };

  // This browser's own marks join the wall at once, even before the shared
  // copy catches up, and pending ones show to their author only.
  const shown = useMemo(() => {
    // In owner mode, marks waiting for approval sit in the queue above, so
    // the owner's own pending marks aren't repeated on the wall below.
    const ids = new Set([...marks, ...pending].map((m) => m.id));
    const extra = mine.filter((m) => !ids.has(m.id) && (m.pending || Date.now() - Date.parse(m.at) < RECENT_MS));
    return [...extra, ...marks];
  }, [marks, mine, pending]);
  const mineIds = useMemo(() => new Map(mine.map((m) => [m.id, m.pending])), [mine]);

  const pinned = (mark, isPending) => {
    rememberMine(mark, isPending);
    setMine(myMarks());
    setFresh(mark.id);
    setDrawing(false);
    setNotice(isPending
      ? "Thanks! Your mark is in. You can see it now, and it goes up for everyone once it’s approved."
      : "Pinned. Thanks for leaving your mark!");
    requestAnimationFrame(() => gridRef.current?.scrollIntoView({ block: "start" }));
  };

  const remove = async (mark) => {
    if (!window.confirm(`Remove the mark from “${mark.name}”? This can’t be undone.`)) return;
    try {
      await removeMark(mark.id, token);
      setMarks((list) => list.filter((m) => m.id !== mark.id));
      setPending((list) => list.filter((m) => m.id !== mark.id));
      forgetMine(mark.id);
      setMine(myMarks());
      setNotice(`Removed the mark from ${mark.name}.`);
    } catch {
      setNotice(`Couldn’t remove the mark from ${mark.name}. Try again in a moment.`);
    }
  };

  const approve = async (mark) => {
    try {
      await approveMark(mark.id, token);
      setPending((list) => list.filter((m) => m.id !== mark.id));
      setMarks((list) => [mark, ...list].sort((a, b) => (a.id < b.id ? -1 : 1)));
      setNotice(`Approved the mark from ${mark.name}.`);
    } catch {
      setNotice(`Couldn’t approve the mark from ${mark.name}. Try again in a moment.`);
    }
  };

  const draw = (
    <button type="button" className="shine-button wall-draw" onClick={() => setDrawing(true)}>
      <LuPencil aria-hidden="true" /> Draw on the wall
    </button>
  );

  return (
    <div className="container page wall">
      <section className="card wall-head" aria-labelledby="wall-title" data-reveal>
        <span className="wall-head-dots" aria-hidden="true" />
        <Hang side="right" />
        <p className="eyebrow">Guestbook</p>
        <h1 id="wall-title" className="wall-title">Sign the <span className="split-dim">wall.</span></h1>
        <p className="wall-lede">
          A board of {(GRID * GRID).toLocaleString("en")} lights is waiting for you. Draw something, sign it,
          and pin it up for whoever comes by next.
        </p>
        <div className="wall-actions">
          {draw}
          <VisitorNumber />
        </div>
      </section>

      {ownerMode && <OwnerBar token={token} onToken={setOwnerToken} pendingCount={pending.length} />}

      {token && pending.length > 0 && (
        <section className="wall-pending" aria-labelledby="pending-title">
          <h2 id="pending-title" className="board-label">Waiting for approval</h2>
          <ul className="wall-grid">
            {pending.map((mark) => (
              <MarkCard key={mark.id} mark={mark} admin onRemove={remove} onApprove={approve} />
            ))}
          </ul>
        </section>
      )}

      <p className="wall-notice" role="status">{notice}</p>

      <div ref={gridRef} className="wall-list">
        {state === "loading" && slow && <SkeletonGrid />}

        {state === "error" && (
          <div className="card wall-empty" role="alert">
            <p className="wall-empty-title">The wall didn’t load.</p>
            <p>Check your connection, then try again.</p>
            <button type="button" className="button" onClick={load}>Try again</button>
          </div>
        )}

        {state === "ready" && shown.length === 0 && (pending.length > 0 ? (
          // The owner, with marks in the queue above: nothing is public yet.
          <div className="card wall-empty">
            <p className="wall-empty-title">Nothing on the public wall yet.</p>
            <p>
              {pending.length === 1
                ? "Approve the mark above and it goes up for everyone."
                : `Approve any of the ${pending.length} marks above and they go up for everyone.`}
            </p>
          </div>
        ) : (
          <div className="card wall-empty">
            <p className="wall-empty-title">No marks yet.</p>
            <p>Be the first to light up the wall.</p>
            <button type="button" className="button" onClick={() => setDrawing(true)}>
              <LuPencil aria-hidden="true" /> Draw the first mark
            </button>
          </div>
        ))}

        {state === "ready" && shown.length > 0 && (
          <ul className="wall-grid" aria-label="Marks on the wall">
            {shown.map((mark, i) => (
              <MarkCard
                key={mark.id}
                mark={mark}
                mine={mineIds.has(mark.id)}
                pending={mineIds.get(mark.id) && !marks.some((m) => m.id === mark.id)}
                fresh={fresh === mark.id}
                admin={Boolean(token)}
                onRemove={remove}
                delay={String((i % 4) * 70)}
              />
            ))}
          </ul>
        )}

        {state === "ready" && next && (
          <div className="wall-more">
            <button type="button" className="button" onClick={loadMore} aria-disabled={loadingMore || undefined}>
              {loadingMore ? "Loading…" : "Show older marks"}
            </button>
            {moreError && <p className="field-error">{moreError}</p>}
          </div>
        )}
      </div>

      <Sketchpad open={drawing} onClose={() => setDrawing(false)} onPinned={pinned} />
    </div>
  );
};

export default Wall;
