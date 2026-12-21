/**
 * A dark artifact hanging in rising dust, drawn on a 2D canvas, and built to
 * be played with.
 *
 * Two of them share one small perspective renderer: near-black faces, edges
 * catching a rim light, and glyphs carved into the faces that a slow scan
 * wakes as it passes.
 *
 * - "cube": a black cube balanced on one corner, turning slowly, a thread of
 *   light falling from its lowest corner to a pool on the ground. Drag to
 *   spin it and let go to throw it. Click and it wakes: its faces burst
 *   apart and snap back, every glyph flashes, it turns a quarter and a ring
 *   rolls out across the ground.
 * - "shattered": a monolith broken into five pieces, light leaking from the
 *   cracks. Bring the cursor near and the cracks open, and the piece level
 *   with the cursor shies away from it. Drag to twist the column, each piece
 *   following the one you hold a beat later. Click and the pieces slam into
 *   one slab, then blow apart and settle.
 *
 * For both, the cursor is the light: faces and edges brighten on its side.
 * The dust parts around it and the stars drift against it.
 *
 * Model units: the cube's half-side is 92 and the ground sits near y = -250.
 * One unit is `scale` CSS px; resize() fits the artifact and its pool of
 * light into the room between the nav and the name (see Hero.jsx).
 */
import { clamp } from "../../lib/canvas";

export const ARTIFACTS = {
  cube: {
    label: "Cube",
    hint: "Drag to spin it. Click to wake it.",
    aria: "A black cube balanced on one corner, rim-lit, glyphs carved into its faces, a thread of light falling from its lowest corner into rising dust.",
  },
  shattered: {
    label: "Monolith",
    hint: "Drag to twist it. Click to make it whole.",
    aria: "A black monolith broken into five floating pieces, glyphs carved into them, light and dust leaking from the cracks between.",
  },
};

const TAU = Math.PI * 2;
const F = 1000; // distance from the camera to the centre, in model units
const PITCH = 0.15; // the camera looks down a little

const seeded = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const gauss = (rand) => (rand() + rand() + rand() - 1.5) * 1.15;
const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const approach = (value, target, rate, dt) => value + (target - value) * (1 - Math.exp(-rate * dt));
/** A damped spring `{ x, v }` pulled toward `target`; `damp` below 1 lets it overshoot. */
const spring = (s, target, dt, k, damp) => {
  s.v += ((target - s.x) * k - s.v * 2 * Math.sqrt(k) * damp) * dt;
  s.x += s.v * dt;
};

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rotX = (a) => ([x, y, z]) => [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
const rotY = (a) => ([x, y, z]) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];
const rotZ = (a) => ([x, y, z]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];
const move = (d) => (p) => [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
const chain = (...steps) => (p) => steps.reduce((q, step) => step(q), p);
const view = rotX(PITCH);

// Where the light comes from when the cursor is away: up and to the right.
const BASE_LIGHT = unit([0.55, 0.6, 0.6]);

/** The outward normal of a face whose corners run clockwise seen from outside. */
const normalOf = (pts) => {
  const n = [0, 0, 0];
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    n[0] += (p[1] - q[1]) * (p[2] + q[2]);
    n[1] += (p[2] - q[2]) * (p[0] + q[0]);
    n[2] += (p[0] - q[0]) * (p[1] + q[1]);
  }
  return unit([-n[0], -n[1], -n[2]]);
};

const edgeKey = (a, b) => {
  const s = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)},${p[2].toFixed(1)}`;
  const ka = s(a);
  const kb = s(b);
  return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
};

// Glyphs: one to three short strokes in a unit cell.
const SHAPES = [
  [[0.2, 0.5, 0.8, 0.5]],
  [[0.5, 0.15, 0.5, 0.85]],
  [[0.2, 0.2, 0.8, 0.8]],
  [[0.2, 0.8, 0.8, 0.2]],
  [[0.2, 0.3, 0.8, 0.3], [0.5, 0.3, 0.5, 0.85]],
  [[0.2, 0.2, 0.5, 0.8], [0.5, 0.8, 0.8, 0.2]],
  [[0.25, 0.25, 0.25, 0.75], [0.25, 0.75, 0.75, 0.75]],
  [[0.2, 0.5, 0.8, 0.5], [0.5, 0.2, 0.5, 0.8]],
];

const glyphCells = ({ cols, rows, padU = 0.14, padV = 0.07 }, rand) => {
  const du = (1 - 2 * padU) / cols;
  const dv = (1 - 2 * padV) / rows;
  const cells = [];
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const shape = SHAPES[Math.floor(rand() * SHAPES.length)];
      if (rand() < 0.18) continue;
      cells.push({ u: padU + (i + 0.5) * du, v: padV + (j + 0.5) * dv, du, dv, shape });
    }
  }
  return cells;
};

// A box's faces, each listed top-left, top-right, bottom-right, bottom-left
// as seen from outside, with the way it faces.
const BOX = {
  front: { out: [0, 0, 1], pts: [[-1, 1, 1], [1, 1, 1], [1, -1, 1], [-1, -1, 1]] },
  back: { out: [0, 0, -1], pts: [[1, 1, -1], [-1, 1, -1], [-1, -1, -1], [1, -1, -1]] },
  right: { out: [1, 0, 0], pts: [[1, 1, 1], [1, 1, -1], [1, -1, -1], [1, -1, 1]] },
  left: { out: [-1, 0, 0], pts: [[-1, 1, -1], [-1, 1, 1], [-1, -1, 1], [-1, -1, -1]] },
  top: { out: [0, 1, 0], pts: [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]] },
  bottom: { out: [0, -1, 0], pts: [[-1, -1, 1], [1, -1, 1], [1, -1, -1], [-1, -1, -1]] },
};
const box = (a, b, c, glyphs, rand) =>
  Object.entries(BOX).map(([name, { out, pts }], index) => ({
    index,
    out,
    pts: pts.map(([x, y, z]) => [x * a, y * b, z * c]),
    cells: glyphs[name] ? glyphCells(glyphs[name], rand) : null,
  }));

const buildCube = () => {
  const rand = seeded(7);
  const all = { cols: 5, rows: 5, padU: 0.15, padV: 0.15 };
  const half = 92;
  return {
    half,
    ground: -250,
    faces: box(half, half, half, { front: all, back: all, left: all, right: all, top: all, bottom: all }, rand),
    corners: [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x * half, y * half, z * half]))),
  };
};

const buildShattered = () => {
  const rand = seeded(11);
  const height = 300;
  let top = height / 2;
  const pieces = [0.2, 0.16, 0.25, 0.14, 0.25].map((share) => {
    const h = height * share;
    const y = top - h / 2;
    top -= h;
    return {
      h,
      y,
      twist: { rz: -0.05 + 0.1 * rand(), ry: -0.12 + 0.24 * rand(), dx: -8 + 16 * rand() },
      faces: box(48, h / 2, 11, { front: { cols: 5, rows: Math.max(2, Math.round(h / 13)), padV: 0.12 } }, rand),
    };
  });
  return { ground: -260, pieces };
};

// How far the shattered pieces sit apart at rest: hairline cracks.
const REST_APART = 0.35;
const LIFT = 16; // the shattered column floats this far up

/**
 * Starts an artifact of `kind` ("cube" or "shattered") on `canvas`.
 * The caller supplies the layout and forwards pointer input: pointer() for
 * moves, grab() and release() around a drag, explode() for a click.
 */
export const createArtifact = (canvas, { kind = "cube", reduced = false } = {}) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const cube = kind === "cube" ? buildCube() : null;
  const shattered = kind === "shattered" ? buildShattered() : null;
  const model = cube || shattered;

  const state = {
    W: 1,
    H: 1,
    dpr: 1,
    layout: null,
    scale: 1,
    clock: reduced ? 6 : 0,
    last: 0,
    running: false,
    frame: 0,
    pointer: { x: -1e4, y: -1e4, inside: false },
    near: 0, // how close the cursor is to the artifact, 0 → 1
    turn: [0, 0], // lean toward the cursor, −1 → 1 on each axis
    light: [...BASE_LIGHT], // where the light comes from, in view space
    lightMix: 0, // how much the cursor has taken over the light
    parallax: [0, 0],
    yaw: 0, // turned by dragging, carried on by a throw
    spinVel: 0,
    tilt: { x: 0, v: 0 }, // dragged up or down, springs back
    grab: null,
    grabPiece: 2,
    spin: 0, // the cube's quarter turns
    spinTarget: 0,
    wakeAt: -1e9,
    whole: 0, // the shattered pieces slammed together, 0 → 1
    burst: 0, // the shattered pieces blown apart after a slam
    burstDue: false,
    apart: REST_APART,
    slamAt: -1e9,
    pieces: shattered
      ? shattered.pieces.map((piece, i) => ({
          x: { x: piece.twist.dx * REST_APART, v: 0 },
          y: { x: piece.y + (2 - i) * 20 * REST_APART + LIFT, v: 0 },
          rz: { x: piece.twist.rz * REST_APART, v: 0 },
          yaw: 0,
        }))
      : [],
    groundY: 0, // where the pool of light sits, in CSS px
    stars: [],
    dust: [],
  };

  const project = (p) => {
    const { cx, cy } = state.layout;
    const k = (state.scale * F) / (F - p[2]);
    return [cx + p[0] * k, cy - p[1] * k];
  };

  const scatter = () => {
    const { W, H, layout, scale, groundY } = state;
    const rand = seeded(1610);
    const [left, top, right, bottom] = layout.keep;
    state.stars = [];
    const count = clamp(Math.round((W * H) / 2600), 150, 900);
    for (let i = 0; i < count; i += 1) {
      const x = rand() * W;
      const y = rand() * H;
      if (x > left - 36 && x < right + 36 && y > top - 36 && y < bottom + 36) continue;
      state.stars.push({ x, y, b: rand() ** 3, p: rand() * TAU });
    }
    state.dust = Array.from({ length: Math.round(760 * clamp(scale, 0.55, 1.4)) }, () => {
      const x = layout.cx + gauss(rand) * 190 * scale;
      return {
        x,
        home: x,
        vx: 0,
        wy: 0,
        y: rand() * groundY,
        vy: (16 + rand() * 36) * Math.max(0.6, scale),
        b: 0.3 + 0.7 * rand(),
        kick: 0,
      };
    });
  };

  /** Whether (x, y), in CSS px, is over the artifact. */
  const hits = (x, y) => {
    if (!state.layout || reduced) return false;
    const { cx, cy } = state.layout;
    const s = state.scale;
    if (cube) return Math.hypot(x - cx, y - (cy - 12 * s)) < 165 * s;
    return Math.abs(x - cx) < 85 * s && Math.abs(y - (cy - LIFT * s)) < 235 * s;
  };

  /** Throws the dust up and out from the artifact. */
  const kickDust = (strength) => {
    const { cx, cy } = state.layout;
    const s = state.scale;
    for (const p of state.dust) {
      const dx = p.x - cx;
      const dy = p.y - cy;
      const d = Math.hypot(dx, dy) || 1;
      const near = Math.exp(-((d / (230 * s)) ** 2)) * strength * Math.max(0.6, s);
      p.kick += (140 + 180 * Math.random()) * near;
      p.vx += (dx / d) * 280 * near;
    }
  };

  const glow = (x, y, r, alpha, squash = 1) => {
    if (alpha <= 0.002 || r <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, squash);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, `rgba(255,255,255,${Math.min(1, alpha)})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, 2 * r, 2 * r);
    ctx.restore();
  };

  /**
   * Draws solid pieces: each is a convex box (faces in model space plus a
   * transform into the world), optionally burst apart along its faces.
   * Pieces go back to front by their distance from the camera, so a column
   * of them overlaps correctly above and below the eye; within a piece only
   * the faces turned to the camera are drawn. Edges catch the light, glyphs
   * wake under the scan, the cursor and a flash.
   */
  const solids = (pieces, flash) => {
    const t = state.clock;
    const s = state.scale;
    const { pointer, light, lightMix } = state;
    // The light's direction on screen, for the rim.
    const lh = Math.hypot(light[0], light[1]) || 1;
    const rimX = light[0] / lh;
    const rimY = light[1] / lh;

    const order = pieces
      .map((piece) => {
        const c = view(piece.transform([0, 0, 0]));
        return { piece, c, far: Math.hypot(c[0], c[1], F - c[2]) };
      })
      .sort((a, b) => b.far - a.far);

    for (const { piece, c: middle } of order) {
      const centre = project(middle);
      const counts = new Map();
      const faces = [];
      for (const face of piece.faces) {
        const push = piece.explode || 0;
        const pts = face.pts.map((p) =>
          view(piece.transform(push ? [p[0] + face.out[0] * push, p[1] + face.out[1] * push, p[2] + face.out[2] * push] : p)),
        );
        const n = normalOf(pts);
        const c = [0, 1, 2].map((k) => pts.reduce((sum, p) => sum + p[k], 0) / pts.length);
        const facing = dot(n, unit(sub([0, 0, F], c)));
        if (facing <= 0.001) continue;
        faces.push({ face, pts, n, facing, depth: F - c[2] });
        for (let i = 0; i < pts.length; i += 1) {
          const key = edgeKey(pts[i], pts[(i + 1) % pts.length]);
          counts.set(key, (counts.get(key) || 0) + 1);
        }
      }
      faces.sort((a, b) => b.depth - a.depth);

      for (const { face, pts, n, facing } of faces) {
        const screen = pts.map(project);
        const ys = screen.map((p) => p[1]);
        const lit = Math.max(0, dot(n, light));
        const v = Math.round(13 + (30 + 18 * lightMix) * lit);
        const d = Math.round(v * 0.35);
        const fill = ctx.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys));
        fill.addColorStop(0, `rgb(${v},${v},${v})`);
        fill.addColorStop(1, `rgb(${d},${d},${d})`);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
        ctx.fillStyle = fill;
        ctx.beginPath();
        screen.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.fill();

        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 1;
        if (face.cells) {
          const [a, b, cc, dd] = pts;
          const at = (u, w) => project(lerp3(lerp3(a, b, u), lerp3(dd, cc, u), w));
          const scanV = ((t * 0.16 + face.index * 0.29) % 1.5) - 0.25;
          const shown = Math.min(1, facing * 1.4);
          for (const cell of face.cells) {
            const mid = at(cell.u, cell.v);
            const cursor = pointer.inside ? Math.exp(-((Math.hypot(mid[0] - pointer.x, mid[1] - pointer.y) / (52 * s)) ** 2)) : 0;
            const scan = Math.exp(-(((cell.v - scanV) / 0.08) ** 2));
            ctx.globalAlpha = clamp(shown * (0.08 + 0.3 * lit * lightMix + 0.8 * scan + 0.95 * cursor + 0.9 * flash), 0, 1);
            ctx.beginPath();
            for (const [x0, y0, x1, y1] of cell.shape) {
              const p0 = at(cell.u + (x0 - 0.5) * cell.du * 0.62, cell.v + (y0 - 0.5) * cell.dv * 0.62);
              const p1 = at(cell.u + (x1 - 0.5) * cell.du * 0.62, cell.v + (y1 - 0.5) * cell.dv * 0.62);
              ctx.moveTo(p0[0], p0[1]);
              ctx.lineTo(p1[0], p1[1]);
            }
            ctx.stroke();
          }
        }

        // Outline edges catch the rim light on the side the light comes from.
        // Bright ones get a wide faint stroke under them for a glow: a
        // shadow blur would look the same but stall every frame of a flash.
        for (let i = 0; i < screen.length; i += 1) {
          const p = screen[i];
          const q = screen[(i + 1) % screen.length];
          const outline = counts.get(edgeKey(pts[i], pts[(i + 1) % pts.length])) === 1;
          const mx = (p[0] + q[0]) / 2 - centre[0];
          const my = (p[1] + q[1]) / 2 - centre[1];
          const rim = clamp(0.5 + (mx * rimX - my * rimY) / (piece.rim * s), 0, 1);
          const alpha = Math.min(1, (outline ? 0.16 + 0.74 * rim ** 1.5 : 0.12 + 0.5 * lit) + 0.3 * flash);
          ctx.beginPath();
          ctx.moveTo(p[0], p[1]);
          ctx.lineTo(q[0], q[1]);
          if (alpha > 0.5) {
            ctx.globalAlpha = (alpha - 0.5) * 0.22;
            ctx.lineWidth = 5;
            ctx.stroke();
            ctx.globalAlpha = (alpha - 0.5) * 0.4;
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }
          ctx.globalAlpha = alpha;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }
    ctx.globalCompositeOperation = "lighter";
  };

  const ring = (x, y, since) => {
    const p = since / 1.6;
    if (p <= 0 || p >= 1) return;
    const r = (1 - (1 - p) ** 3) * 560 * state.scale;
    ctx.save();
    ctx.globalAlpha = 0.7 * (1 - p);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.16, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  };

  const update = (dt) => {
    const { pointer, layout } = state;
    const { cx, cy } = layout;
    const t = state.clock;
    const s = state.scale;
    const held = Boolean(state.grab);

    let dist = Infinity;
    if (pointer.inside) {
      dist = cube
        ? Math.max(0, Math.hypot(pointer.x - cx, pointer.y - cy) - 120 * s)
        : Math.hypot(Math.max(0, Math.abs(pointer.x - cx) - 50 * s), Math.max(0, Math.abs(pointer.y - cy) - 170 * s));
    }
    state.near = approach(state.near, clamp(1 - dist / (260 * s), 0, 1), 3, dt);

    // It leans toward the cursor, and the cursor becomes its light.
    const lean =
      pointer.inside && !held
        ? [clamp((pointer.x - cx) / (state.W * 0.35), -1, 1), clamp((pointer.y - cy) / (state.H * 0.4), -1, 1)]
        : [0, 0];
    state.turn = state.turn.map((v, i) => approach(v, lean[i], 2.2, dt));
    state.lightMix = approach(state.lightMix, pointer.inside ? 0.35 + 0.65 * state.near : 0, 3, dt);
    const toward = pointer.inside ? unit([(pointer.x - cx) / (220 * s), -(pointer.y - cy) / (220 * s), 0.9]) : BASE_LIGHT;
    const target = unit(lerp3(BASE_LIGHT, toward, state.lightMix));
    state.light = unit(state.light.map((v, i) => approach(v, target[i], 6, dt)));
    const par = pointer.inside ? [pointer.x / state.W - 0.5, pointer.y / state.H - 0.5] : [0, 0];
    state.parallax = state.parallax.map((v, i) => approach(v, par[i], 2, dt));

    // A throw carries on and dies down; a tilt springs back.
    if (!held) {
      state.yaw += state.spinVel * dt;
      state.spinVel *= Math.exp(-1.3 * dt);
      spring(state.tilt, 0, dt, 26, 0.5);
      // The column settles facing you again.
      if (shattered && Math.abs(state.spinVel) < 0.7) {
        state.yaw = approach(state.yaw, Math.round(state.yaw / TAU) * TAU, 1.4, dt);
      }
    }
    state.spin = approach(state.spin, state.spinTarget, 3.5, dt);

    if (shattered) {
      const since = t - state.wakeAt;
      const slamming = since >= 0 && since < 0.8;
      const before = state.whole;
      state.whole = approach(state.whole, slamming ? 1 : 0, slamming ? 16 : 5, dt);
      if (before < 0.96 && state.whole >= 0.96) state.slamAt = t;
      if (state.burstDue && since >= 0.8) {
        state.burstDue = false;
        state.burst = 1.8;
        kickDust(1);
      }
      state.burst = approach(state.burst, 0, 1.3, dt);
      const apart = (REST_APART + 1.15 * state.near + state.burst) * (1 - state.whole);
      state.apart = apart;
      const lift = LIFT + Math.sin(t * 0.7) * 5;
      shattered.pieces.forEach((piece, i) => {
        const ps = state.pieces[i];
        const y = piece.y + (2 - i) * 20 * apart + Math.sin(t * 0.9 + i * 1.3) * 3 * (0.4 + apart) + lift;
        // The piece level with the cursor shies away from it.
        let push = 0;
        if (pointer.inside && !held) {
          const level = Math.exp(-(((pointer.y - (cy - y * s)) / (Math.max(piece.h, 45) * 0.8 * s)) ** 2));
          const across = clamp(1 - Math.abs(pointer.x - cx) / (170 * s), 0, 1);
          push = Math.tanh((cx + ps.x.x * s - pointer.x) / (24 * s)) * level * across;
        }
        spring(ps.x, piece.twist.dx * apart + push * 34, dt, 70, 0.4);
        spring(ps.y, y, dt, 110, 0.55);
        spring(ps.rz, piece.twist.rz * apart - push * 0.18, dt, 70, 0.4);
        // Twisting: each piece follows the column, the farther from the one
        // held the later.
        ps.yaw = approach(ps.yaw, state.yaw, 14 / (1 + 1.5 * Math.abs(i - state.grabPiece)), dt);
      });
    }

    // Dust rises off the pool of light and parts around the cursor.
    const R = 60 * s;
    const drag = Math.exp(-2.6 * dt);
    for (const p of state.dust) {
      const lane = Math.exp(-(((p.home - cx) / (95 * s)) ** 2));
      p.kick = approach(p.kick, 0, 2.5, dt);
      p.y -= (p.vy * (1 + lane * 1.8) + p.kick) * dt;
      if (pointer.inside) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 9 * R * R) {
          const d = Math.sqrt(d2) || 1;
          const f = Math.exp(-d2 / (R * R)) * 1100 * Math.max(0.6, s) * dt;
          p.vx += (dx / d) * f;
          p.wy += (dy / d) * f;
        }
      }
      p.vx += (p.home - p.x) * 2 * dt;
      p.vx *= drag;
      p.wy *= drag;
      p.x += (p.vx + Math.sin(p.y * 0.02 + p.b * 9) * 6) * dt;
      p.y += p.wy * dt;
      if (p.y < -12) {
        p.x = p.home;
        p.y = state.groundY + Math.random() * 8 * s;
        p.vx = 0;
        p.wy = 0;
        p.kick = 0;
      }
    }
  };

  const drawDust = () => {
    const { cx } = state.layout;
    const s = state.scale;
    ctx.fillStyle = "#fff";
    for (const p of state.dust) {
      const lane = Math.exp(-(((p.home - cx) / (95 * s)) ** 2));
      const risen = clamp((state.groundY - p.y) / (36 * s), 0, 1);
      ctx.globalAlpha = p.b * (0.1 + 0.5 * lane) * risen;
      ctx.fillRect(p.x, p.y, 1, (2 + lane * 7) * Math.max(0.7, s));
    }
  };

  const drawCube = () => {
    const t = state.clock;
    const s = state.scale;
    const { cx, cy } = state.layout;
    const since = t - state.wakeAt;
    const flash = since >= 0 ? Math.exp(-since * 2.4) : 0;
    // Out fast, back slower: peaks at 1 about a tenth of a second in.
    const burst = since >= 0 ? (Math.exp(-since * 3.2) * (1 - Math.exp(-since * 22))) / 0.65 : 0;
    const [tx, ty] = state.turn;
    const bob = 12 + Math.sin(t * 0.8) * 7;
    const transform = chain(
      rotZ(Math.PI / 4),
      rotX(-Math.atan(1 / Math.SQRT2)),
      rotY(state.yaw + state.spin + t * 0.22 + tx * 0.5),
      rotX(ty * 0.22 + state.tilt.x),
      move([0, bob, 0]),
    );
    const world = cube.corners.map(transform);
    const low = world.reduce((m, p) => (p[1] < m[1] ? p : m));
    const tip = project(view(low));
    const floor = project(view([low[0], cube.ground, low[2]]));
    const ground = project(view([0, cube.ground, 0]));

    glow(cx, cy, 300 * s, 0.07 + 0.05 * state.near + 0.1 * flash);
    glow(ground[0], ground[1], 270 * s, 0.18 + 0.1 * state.near + 0.25 * flash, 0.16);
    drawDust();

    const beam = ctx.createLinearGradient(0, tip[1], 0, floor[1]);
    beam.addColorStop(0, `rgba(255,255,255,${Math.min(1, 0.7 + 0.3 * Math.max(state.near, flash))})`);
    beam.addColorStop(1, "rgba(255,255,255,0)");
    ctx.globalAlpha = 1;
    ctx.fillStyle = beam;
    ctx.fillRect(tip[0] - 0.75, tip[1], 1.5, Math.max(0, floor[1] - tip[1]));

    solids([{ faces: cube.faces, transform, explode: burst * 26, rim: 120 }], flash);
    glow(tip[0], tip[1], 12 * Math.max(0.7, s) * (1 + flash + 0.4 * state.near), 0.9);
    ring(ground[0], ground[1], since);
  };

  const drawShattered = () => {
    const t = state.clock;
    const s = state.scale;
    const { cx, cy } = state.layout;
    const [tx, ty] = state.turn;
    const { apart } = state;
    const turn = -0.32 + Math.sin(t * 0.21) * 0.14 + tx * 0.35;
    const column = rotX(ty * 0.15 + state.tilt.x);
    const placed = shattered.pieces.map((piece, i) => {
      const ps = state.pieces[i];
      return {
        x: ps.x.x,
        y: ps.y.x,
        h: piece.h,
        faces: piece.faces,
        rim: 60,
        transform: chain(rotZ(ps.rz.x), rotY(turn + ps.yaw + piece.twist.ry * apart), move([ps.x.x, ps.y.x, 0]), column),
      };
    });
    const flash = t >= state.slamAt ? Math.exp(-(t - state.slamAt) * 2.6) : 0;
    const ground = project(view([0, shattered.ground, 0]));

    glow(cx, cy, 300 * s, 0.08 + 0.05 * state.near + 0.1 * flash);
    glow(ground[0], ground[1], 270 * s, 0.18 + 0.1 * state.near + 0.3 * flash, 0.16);
    drawDust();

    // Light through the cracks: a soft glow and a hairline, behind the pieces.
    const seams = [];
    for (let i = 0; i < placed.length - 1; i += 1) {
      const upper = placed[i].y - placed[i].h / 2;
      const lower = placed[i + 1].y + placed[i + 1].h / 2;
      const gap = upper - lower;
      if (gap > 0.6) {
        const at = project(view(column([(placed[i].x + placed[i + 1].x) / 2, (upper + lower) / 2, 0])));
        seams.push({ i, at, strength: clamp(gap / 18, 0, 1.4) });
      }
    }
    for (const { at, strength } of seams) {
      glow(at[0], at[1], 70 * s, (0.2 + 0.16 * state.near) * strength, 0.14);
      const w = 66 * s;
      const line = ctx.createLinearGradient(at[0] - w, 0, at[0] + w, 0);
      line.addColorStop(0, "rgba(255,255,255,0)");
      line.addColorStop(0.5, "rgba(255,255,255,1)");
      line.addColorStop(1, "rgba(255,255,255,0)");
      ctx.globalAlpha = Math.min(1, 0.55 * strength);
      ctx.fillStyle = line;
      ctx.fillRect(at[0] - w, at[1] - 0.6, 2 * w, 1.2);
    }

    solids(placed, flash);

    // Sparks streaming out of each crack, each on its own steady loop.
    ctx.fillStyle = "#fff";
    for (const { i, at, strength } of seams) {
      for (let k = 0; k < 28; k += 1) {
        const a = hash(k + i * 53);
        const b = hash(k * 3.7 + i * 11);
        const life = (t * (0.3 + 0.45 * b) + a) % 1;
        const x = at[0] + (a - 0.5) * 2 * (34 + 70 * life) * s;
        const y = at[1] + ((b - 0.5) * 5 - life * (b > 0.35 ? 16 : -10)) * s;
        ctx.globalAlpha = (1 - life) * (0.3 + 0.6 * b) * Math.min(1, strength);
        ctx.fillRect(x, y, 1.3, 1.3);
      }
    }
    ring(ground[0], ground[1], t - state.slamAt);
  };

  const draw = () => {
    if (!state.layout) return;
    const { W, H, dpr } = state;
    const t = state.clock;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = "#fff";
    const [px, py] = state.parallax;
    for (const star of state.stars) {
      ctx.globalAlpha = 0.1 + 0.6 * star.b * (0.75 + 0.25 * Math.sin(t * 1.3 + star.p));
      const z = star.b > 0.75 ? 1.6 : 1;
      const depth = 0.3 + star.b;
      ctx.fillRect(star.x - px * 22 * depth, star.y - py * 14 * depth, z, z);
    }
    if (cube) drawCube();
    else drawShattered();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  };

  const tick = (now) => {
    if (!state.running) return;
    const dt = Math.min(0.05, (now - state.last) / 1000 || 0);
    state.last = now;
    state.clock += dt;
    if (state.layout) {
      update(dt);
      draw();
    }
    state.frame = requestAnimationFrame(tick);
  };

  const stop = () => {
    state.running = false;
    cancelAnimationFrame(state.frame);
  };

  return {
    resize(W, H, dpr, layout) {
      // Fit the artifact and its pool of light into the room between the
      // nav and the name, so nothing runs down behind the letters.
      const [up, down] = cube ? [185, 280] : [250, 290];
      let top = layout.navH + 20;
      // Below the switcher, where it sits over the artifact's column.
      const { chrome } = layout;
      const reach = 190 * (layout.G / 420);
      if (chrome && chrome.left < layout.cx + reach && chrome.right > layout.cx - reach) {
        top = Math.max(top, chrome.bottom + 12);
      }
      const floor = layout.nameTop > top + 120 ? layout.nameTop - 14 : H * 0.62;
      const scale = Math.min(layout.G / 420, (floor - top) / (up + down));
      const cy = top + (floor - top - (up + down) * scale) / 2 + up * scale;
      Object.assign(state, { W, H, dpr, layout: { ...layout, cy }, scale });
      state.groundY = project(view([0, model.ground, 0]))[1];
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      scatter();
      draw();
    },
    start() {
      if (reduced || state.running) return;
      state.running = true;
      state.last = performance.now();
      state.frame = requestAnimationFrame(tick);
    },
    stop,
    pointer(x, y) {
      const held = state.grab;
      if (held) {
        const now = performance.now();
        const dt = Math.max(0.008, (now - held.t) / 1000);
        const turn = ((x - held.x) * 0.011) / Math.max(0.6, state.scale);
        state.yaw += turn;
        state.tilt.x = clamp(state.tilt.x + (y - held.y) * 0.005, -0.55, 0.55);
        state.tilt.v = 0;
        state.spinVel = state.spinVel * 0.5 + clamp(turn / dt, -14, 14) * 0.5;
        Object.assign(held, { x, y, t: now });
      }
      Object.assign(state.pointer, { x, y, inside: true });
    },
    leave() {
      state.pointer.inside = false;
    },
    hits,
    /** Takes hold of the artifact at (x, y) to spin or twist it; false if it isn't there. */
    grab(x, y) {
      if (!hits(x, y)) return false;
      state.grab = { x, y, t: performance.now() };
      state.spinVel = 0;
      if (shattered) {
        const { cy } = state.layout;
        const offsets = state.pieces.map((ps) => Math.abs(y - (cy - ps.y.x * state.scale)));
        state.grabPiece = offsets.indexOf(Math.min(...offsets));
      }
      return true;
    },
    /** Lets go; a quick flick keeps it spinning. */
    release() {
      const held = state.grab;
      if (!held) return;
      state.grab = null;
      // Held still before letting go: no throw.
      if (performance.now() - held.t > 90) state.spinVel = 0;
    },
    /** Wakes the cube, or slams the pieces together and blows them apart. */
    explode() {
      if (reduced || !state.layout || state.clock - state.wakeAt < 1.2) return;
      state.wakeAt = state.clock;
      if (cube) {
        state.spinTarget += Math.PI / 2;
        kickDust(1);
      } else {
        state.burstDue = true;
        kickDust(0.4);
      }
    },
    destroy() {
      stop();
    },
  };
};
