import { useEffect, useRef, useState } from "react";
import { FiX } from "react-icons/fi";
import { LuEraser, LuFlipHorizontal2, LuPaintBucket, LuPencil, LuTrash2, LuUndo2 } from "react-icons/lu";
import { CELLS, GRID, MIN_LIT, NAME_MAX, NOTE_MAX, PALETTE, checkMark, textLength } from "../../../shared/wall";
import { clamp, fitCanvas } from "../../lib/canvas";
import { ApiError, clearDraft, loadDraft, pinMark, saveDraft } from "../../lib/wallApi";
import { paintBoard } from "./paintBoard";

const TOOLS = [
  { id: "pen", label: "Pen", key: "p", Icon: LuPencil },
  { id: "erase", label: "Eraser", key: "e", Icon: LuEraser },
  { id: "fill", label: "Fill", key: "f", Icon: LuPaintBucket },
];
const SIZES = [1, 2, 3];
const HISTORY = 40;

const toDots = (cells) => Array.from(cells, (v) => v).join("");
const fromDots = (dots) => {
  const cells = new Uint8Array(CELLS);
  if (typeof dots === "string" && dots.length === CELLS) {
    for (let i = 0; i < CELLS; i += 1) cells[i] = clamp(dots.charCodeAt(i) - 48, 0, PALETTE.length - 1) || 0;
  }
  return cells;
};
const countLit = (cells) => cells.reduce((n, v) => n + (v ? 1 : 0), 0);

// Cells on a straight line between two cells, so quick strokes don't skip.
const lineCells = ([c0, r0], [c1, r1]) => {
  const out = [];
  const dc = Math.abs(c1 - c0);
  const dr = -Math.abs(r1 - r0);
  const sc = c0 < c1 ? 1 : -1;
  const sr = r0 < r1 ? 1 : -1;
  let err = dc + dr;
  let c = c0;
  let r = r0;
  for (;;) {
    out.push([c, r]);
    if (c === c1 && r === r1) return out;
    const e2 = 2 * err;
    if (e2 >= dr) { err += dr; c += sc; }
    if (e2 <= dc) { err += dc; r += sr; }
  }
};

/**
 * The drawing board: a dialog where a visitor lights up a 32 × 32 board,
 * signs it and pins it to the wall. The drawing and the name are kept as a
 * draft, so closing the board loses nothing.
 */
const Sketchpad = ({ open, onClose, onPinned }) => {
  const dialogRef = useRef(null);
  const canvasRef = useRef(null);
  const nameRef = useRef(null);
  const noteRef = useRef(null);
  const draft = useRef(null);
  if (draft.current === null) draft.current = loadDraft() || {};
  const cells = useRef(fromDots(draft.current.dots));
  const history = useRef([]);
  const view = useRef({ hover: null, cursor: [Math.floor(GRID / 2), Math.floor(GRID / 2)], stroke: null, pressed: false, frame: 0 });
  const opener = useRef(null);

  const [tool, setTool] = useState("pen");
  const [color, setColor] = useState(1);
  const [size, setSize] = useState(1);
  const [mirror, setMirror] = useState(false);
  const [name, setName] = useState(draft.current.name || "");
  const [note, setNote] = useState(draft.current.note || "");
  const [website, setWebsite] = useState("");
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState("");
  const [busy, setBusy] = useState(false);
  const [lit, setLit] = useState(() => countLit(cells.current));

  // Options read inside the canvas handlers.
  const opts = useRef({ tool, color, size, mirror });
  opts.current = { tool, color, size, mirror };

  /* ── Drawing ─────────────────────────────────────────────── */

  const draw = () => {
    const v = view.current;
    if (v.frame) return;
    v.frame = requestAnimationFrame(() => {
      v.frame = 0;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const { ctx, width } = fitCanvas(canvas);
      paintBoard(ctx, width, cells.current);
      const cell = width / GRID;
      const { size: n, mirror: m, tool: t } = opts.current;
      if (m) {
        ctx.save();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
        ctx.setLineDash([3, 5]);
        ctx.beginPath();
        ctx.moveTo(width / 2, 0);
        ctx.lineTo(width / 2, width);
        ctx.stroke();
        ctx.restore();
      }
      const ring = (target, solid) => {
        if (!target) return;
        const span = t === "fill" ? 1 : n;
        const lo = t === "fill" ? 0 : -Math.floor((span - 1) / 2);
        const marks = [[target[0] + lo, target[1] + lo]];
        if (m) marks.push([GRID - 1 - (target[0] + lo + span - 1), target[1] + lo]);
        ctx.strokeStyle = solid ? "#fff" : "rgba(255, 255, 255, 0.55)";
        ctx.lineWidth = solid ? 2 : 1.25;
        marks.forEach(([c, r]) => {
          ctx.strokeRect(c * cell + 1, r * cell + 1, span * cell - 2, span * cell - 2);
        });
      };
      ring(v.hover, false);
      if (canvas.matches(":focus-visible")) ring(v.cursor, true);
    });
  };

  const changed = () => {
    setLit(countLit(cells.current));
    setErrors((e) => (e.dots ? { ...e, dots: undefined } : e));
    saveDraft({ dots: toDots(cells.current), name: nameRef.current?.value ?? "", note: noteRef.current?.value ?? "" });
    draw();
  };

  const remember = () => {
    history.current.push(cells.current.slice());
    if (history.current.length > HISTORY) history.current.shift();
  };

  const set = (c, r, value) => {
    if (c < 0 || r < 0 || c >= GRID || r >= GRID) return;
    cells.current[r * GRID + c] = value;
  };

  const brush = ([c, r]) => {
    const { tool: t, color: k, size: n, mirror: m } = opts.current;
    const value = t === "erase" ? 0 : k;
    const lo = -Math.floor((n - 1) / 2);
    for (let dy = 0; dy < n; dy += 1) {
      for (let dx = 0; dx < n; dx += 1) {
        set(c + lo + dx, r + lo + dy, value);
        if (m) set(GRID - 1 - (c + lo + dx), r + lo + dy, value);
      }
    }
  };

  const fill = ([c, r]) => {
    const value = opts.current.color;
    const flood = (sc, sr) => {
      const target = cells.current[sr * GRID + sc];
      if (target === value) return;
      const stack = [[sc, sr]];
      while (stack.length) {
        const [x, y] = stack.pop();
        if (x < 0 || y < 0 || x >= GRID || y >= GRID || cells.current[y * GRID + x] !== target) continue;
        cells.current[y * GRID + x] = value;
        stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
      }
    };
    flood(c, r);
    if (opts.current.mirror) flood(GRID - 1 - c, r);
  };

  const apply = (at) => {
    if (opts.current.tool === "fill") fill(at);
    else brush(at);
  };

  const cellAt = (event) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return [
      clamp(Math.floor(((event.clientX - rect.left) / rect.width) * GRID), 0, GRID - 1),
      clamp(Math.floor(((event.clientY - rect.top) / rect.height) * GRID), 0, GRID - 1),
    ];
  };

  const onPointerDown = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    canvasRef.current.setPointerCapture(event.pointerId);
    const at = cellAt(event);
    remember();
    apply(at);
    view.current.pressed = true;
    view.current.stroke = opts.current.tool === "fill" ? null : at;
    view.current.hover = event.pointerType === "mouse" ? at : null;
    draw();
  };

  const onPointerMove = (event) => {
    const at = cellAt(event);
    const v = view.current;
    if (event.pointerType === "mouse") v.hover = at;
    if (v.stroke) {
      lineCells(v.stroke, at).forEach(brush);
      v.stroke = at;
    }
    draw();
  };

  const endStroke = () => {
    const v = view.current;
    if (!v.pressed) return;
    v.pressed = false;
    v.stroke = null;
    changed();
  };

  const onKeyDown = (event) => {
    const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const v = view.current;
    if (moves[event.key]) {
      event.preventDefault();
      const [dc, dr] = moves[event.key];
      v.cursor = [clamp(v.cursor[0] + dc, 0, GRID - 1), clamp(v.cursor[1] + dr, 0, GRID - 1)];
      // Shift + arrows paints along the way.
      if (event.shiftKey && opts.current.tool !== "fill") {
        remember();
        brush(v.cursor);
        changed();
      }
      draw();
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      remember();
      apply(v.cursor);
      changed();
    }
  };

  const undo = () => {
    const last = history.current.pop();
    if (!last) return;
    cells.current = last;
    changed();
  };

  const clearBoard = () => {
    if (!countLit(cells.current)) return;
    remember();
    cells.current = new Uint8Array(CELLS);
    changed();
  };

  /* ── Dialog ──────────────────────────────────────────────── */

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) {
      opener.current = document.activeElement;
      dialog.showModal();
      document.documentElement.classList.add("dialog-open");
      draw();
    }
    if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    const closed = () => {
      document.documentElement.classList.remove("dialog-open");
      opener.current?.focus?.();
    };
    dialog.addEventListener("close", closed);
    return () => {
      dialog.removeEventListener("close", closed);
      document.documentElement.classList.remove("dialog-open");
    };
  }, []);

  // Redraw when the board changes size (the dialog lays out on open).
  useEffect(() => {
    const canvas = canvasRef.current;
    const v = view.current;
    const observer = new ResizeObserver(() => draw());
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(v.frame);
      v.frame = 0;
    };
  }, []);

  useEffect(() => {
    draw();
  }, [size, mirror, tool]);

  // Shortcuts while the board is open (not while typing).
  const onShortcut = (event) => {
    const typing = event.target.closest("input, textarea");
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z" && !typing) {
      event.preventDefault();
      undo();
      return;
    }
    if (typing || event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    const picked = TOOLS.find((t) => t.key === key);
    if (picked) setTool(picked.id);
    else if (key === "m") setMirror((m) => !m);
    else if (SIZES.includes(Number(key))) setSize(Number(key));
  };

  // A click on the backdrop closes the board, but not one that began on it.
  const pressedBackdrop = useRef(false);

  /* ── Form ────────────────────────────────────────────────── */

  const fieldError = (field, values = { name, note }) => {
    const { errors: found } = checkMark({ ...values, dots: "1".repeat(CELLS) });
    return found[field];
  };

  const keepDraft = (next) => saveDraft({ dots: toDots(cells.current), name, note, ...next });

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const { ok, errors: found, value } = checkMark({ name, note, dots: toDots(cells.current) });
    setErrors(found);
    setAlert("");
    if (!ok) {
      if (found.dots) canvasRef.current.focus();
      else if (found.name) nameRef.current.focus();
      else noteRef.current.focus();
      return;
    }
    setBusy(true);
    try {
      const { mark, pending } = await pinMark({ ...value, website });
      clearDraft();
      cells.current = new Uint8Array(CELLS);
      history.current = [];
      setLit(0);
      setNote("");
      onPinned(mark, pending);
    } catch (error) {
      if (error instanceof ApiError && error.status === 422 && error.data?.errors) {
        setErrors(error.data.errors);
      } else if (error instanceof ApiError && error.status === 429) {
        const minutes = error.data?.minutes || 60;
        setAlert(`You’ve pinned a few marks in the last hour. Your drawing is saved here, so pin it again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`);
      } else {
        setAlert("The wall didn’t answer. Your drawing is saved here, so try pinning it again in a moment.");
      }
    } finally {
      setBusy(false);
    }
  };

  const nameLeft = NAME_MAX - textLength(name);
  const noteLeft = NOTE_MAX - textLength(note);

  return (
    <dialog
      ref={dialogRef}
      className="sketch"
      aria-labelledby="sketch-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onPointerDown={(event) => { pressedBackdrop.current = event.target === dialogRef.current; }}
      onClick={(event) => {
        if (event.target === dialogRef.current && pressedBackdrop.current) onClose();
      }}
      onKeyDown={onShortcut}
    >
      <form className="sketch-inner" onSubmit={submit} noValidate>
        <header className="sketch-head">
          <div>
            <p className="eyebrow">{GRID} × {GRID} lights</p>
            <h2 id="sketch-title" className="sketch-title">Draw your mark</h2>
          </div>
          <button type="button" className="icon-circle sketch-close" onClick={onClose} aria-label="Close the board" title="Close (Esc)">
            <FiX aria-hidden="true" />
          </button>
        </header>

        <div className="sketch-body">
          <div className="sketch-stage">
            <div className="sketch-toolbar" role="toolbar" aria-label="Drawing tools">
              <div className="sketch-group">
                {TOOLS.map(({ id, label, key, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    className={`tool${tool === id ? " is-on" : ""}`}
                    aria-pressed={tool === id}
                    aria-label={label}
                    title={`${label} (${key.toUpperCase()})`}
                    onClick={() => setTool(id)}
                  >
                    <Icon aria-hidden="true" />
                  </button>
                ))}
              </div>
              <div className="sketch-group" aria-label="Brush size" role="group">
                {SIZES.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`tool tool-size${size === n ? " is-on" : ""}`}
                    aria-pressed={size === n}
                    aria-label={`Brush ${n} by ${n}`}
                    title={`Brush ${n}×${n} (${n})`}
                    onClick={() => setSize(n)}
                    disabled={tool === "fill"}
                  >
                    <span className="size-dots" style={{ "--n": n }} aria-hidden="true">
                      {Array.from({ length: n * n }, (_, k) => <i key={k} />)}
                    </span>
                  </button>
                ))}
              </div>
              <div className="sketch-group">
                <button
                  type="button"
                  className={`tool${mirror ? " is-on" : ""}`}
                  aria-pressed={mirror}
                  aria-label="Mirror"
                  title="Mirror left and right (M)"
                  onClick={() => setMirror((m) => !m)}
                >
                  <LuFlipHorizontal2 aria-hidden="true" />
                </button>
                <button type="button" className="tool" aria-label="Undo" title="Undo (Ctrl Z)" onClick={undo}>
                  <LuUndo2 aria-hidden="true" />
                </button>
                <button type="button" className="tool" aria-label="Clear the board" title="Clear the board" onClick={clearBoard}>
                  <LuTrash2 aria-hidden="true" />
                </button>
              </div>
            </div>

            <canvas
              ref={canvasRef}
              className="sketch-board"
              tabIndex={0}
              role="application"
              aria-roledescription="drawing board"
              aria-label={`Drawing board, ${GRID} by ${GRID} lights. Arrow keys move, Space paints, Shift and an arrow paints as it moves.`}
              aria-describedby={errors.dots ? "sketch-dots-error" : "sketch-count"}
              aria-invalid={errors.dots ? true : undefined}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endStroke}
              onPointerCancel={endStroke}
              onPointerLeave={() => { view.current.hover = null; draw(); }}
              onKeyDown={onKeyDown}
              onFocus={draw}
              onBlur={draw}
            />
            {errors.dots
              ? <p id="sketch-dots-error" className="field-error sketch-dots-error">{errors.dots}</p>
              : <p id="sketch-count" className="sketch-count">{lit ? `${lit} lights on` : `Light up at least ${MIN_LIT} dots`}</p>}
          </div>

          <div className="sketch-side">
            <fieldset className="swatches">
              <legend>Colour</legend>
              <div className="swatch-row">
                {PALETTE.slice(1).map((swatch, k) => (
                  <label key={swatch.name} className="swatch" style={{ "--c": swatch.hex }} title={swatch.name}>
                    <input
                      type="radio"
                      name="colour"
                      value={k + 1}
                      checked={color === k + 1}
                      onChange={() => {
                        setColor(k + 1);
                        if (tool === "erase") setTool("pen");
                      }}
                    />
                    <span className="visually-hidden">{swatch.name}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className={`field ${errors.name ? "has-error" : ""}`}>
              <label htmlFor="mark-name">Your name</label>
              <input
                ref={nameRef}
                id="mark-name"
                name="name"
                autoComplete="name"
                maxLength={NAME_MAX * 2}
                value={name}
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? "mark-name-error" : "mark-name-hint"}
                onChange={(event) => {
                  setName(event.target.value);
                  keepDraft({ name: event.target.value });
                  if (errors.name) setErrors((e) => ({ ...e, name: undefined }));
                }}
                onBlur={() => setErrors((e) => ({ ...e, name: fieldError("name") }))}
              />
              {errors.name
                ? <p id="mark-name-error" className="field-error">{errors.name}</p>
                : <p id="mark-name-hint" className={`field-hint${nameLeft < 0 ? " is-over" : ""}`}>{nameLeft} characters left</p>}
            </div>

            <div className={`field ${errors.note ? "has-error" : ""}`}>
              <label htmlFor="mark-note">A note <span>(optional)</span></label>
              <textarea
                ref={noteRef}
                id="mark-note"
                name="note"
                rows="3"
                maxLength={NOTE_MAX * 2}
                value={note}
                aria-invalid={errors.note ? true : undefined}
                aria-describedby={errors.note ? "mark-note-error" : "mark-note-hint"}
                onChange={(event) => {
                  setNote(event.target.value);
                  keepDraft({ note: event.target.value });
                  if (errors.note) setErrors((e) => ({ ...e, note: undefined }));
                }}
                onBlur={() => setErrors((e) => ({ ...e, note: fieldError("note") }))}
              />
              {errors.note
                ? <p id="mark-note-error" className="field-error">{errors.note}</p>
                : <p id="mark-note-hint" className={`field-hint${noteLeft < 0 ? " is-over" : ""}`}>{noteLeft} characters left</p>}
            </div>

            {/* People never see this field; bots fill it in. Its name and label
                mean nothing to browser autofill, which would otherwise fill a
                "website" field for real visitors and get their mark dropped. */}
            <div className="sketch-trap" aria-hidden="true">
              <label htmlFor="mark-extra">Leave this empty</label>
              <input id="mark-extra" name="extra" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
            </div>

            {alert && <p className="sketch-alert" role="alert">{alert}</p>}

            <div className="sketch-actions">
              <button type="button" className="sketch-later" onClick={onClose}>Save for later</button>
              <button type="submit" className="submit sketch-pin" aria-disabled={busy || undefined}>
                {busy ? "Pinning…" : "Pin to the wall"}
              </button>
            </div>
          </div>
        </div>
      </form>
    </dialog>
  );
};

export default Sketchpad;
