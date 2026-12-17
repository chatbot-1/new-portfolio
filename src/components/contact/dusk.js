/**
 * Dusk: the daylight dims to night as you scroll, stars come out one by one,
 * and then a constellation draws itself between them, spelling SAY HELLO.
 * `draw(progress, time)` renders the sky for a scroll progress of 0..1.
 */
import { smoothstep } from "../../lib/canvas";

const TAU = Math.PI * 2;

// Each letter as strokes through its stars, in a 0.7 × 1 box (y down).
const LETTERS = {
  S: [[[0.66, 0.14], [0.48, 0.01], [0.18, 0.03], [0.03, 0.2], [0.13, 0.42], [0.55, 0.57], [0.69, 0.78], [0.54, 0.97], [0.2, 0.99], [0.02, 0.86]]],
  A: [[[0, 1], [0.35, 0], [0.7, 1]], [[0.14, 0.62], [0.56, 0.62]]],
  Y: [[[0, 0], [0.35, 0.48], [0.7, 0]], [[0.35, 0.48], [0.35, 1]]],
  H: [[[0, 0], [0, 1]], [[0.7, 0], [0.7, 1]], [[0, 0.5], [0.7, 0.5]]],
  E: [[[0.62, 0], [0, 0], [0, 1], [0.62, 1]], [[0, 0.5], [0.48, 0.5]]],
  L: [[[0, 0], [0, 1], [0.6, 1]]],
  O: [[[0.35, 0], [0.63, 0.14], [0.7, 0.5], [0.63, 0.86], [0.35, 1], [0.07, 0.86], [0, 0.5], [0.07, 0.14], [0.35, 0]]],
};

const seeded = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

export const createDusk = (canvas) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const state = { W: 0, H: 0, dpr: 1, field: [], segments: [], stars: [] };

  /** Lays the words out as segments between stars, in drawing order. */
  const layout = () => {
    const { W, H } = state;
    const lines = W < 700 ? ["SAY", "HELLO"] : ["SAY HELLO"];
    const longest = Math.max(...lines.map((line) => line.length));
    const size = Math.min((W * 0.86) / (longest * 1.02), (H * 0.55) / (lines.length * 1.35), 230);
    const rand = seeded(97);
    const segments = [];
    const stars = [];
    const starAt = new Map();
    const star = (x, y) => {
      const key = `${Math.round(x)},${Math.round(y)}`;
      if (!starAt.has(key)) {
        starAt.set(key, stars.length);
        stars.push({ x, y, at: segments.length, size: 1.6 + rand() * 1.6, spike: rand() < 0.45, phase: rand() * TAU });
      }
      return stars[starAt.get(key)];
    };
    lines.forEach((line, row) => {
      const width = line.length * size * 1.02 - size * 0.32;
      let x = (W - width) / 2;
      const y = H / 2 - (lines.length * size * 1.35) / 2 + row * size * 1.35 + size * 0.12;
      [...line].forEach((ch) => {
        if (ch === " ") {
          x += size * 0.6;
          return;
        }
        // A little wander, so the stars don't sit on a perfect grid.
        const wobble = () => (rand() - 0.5) * size * 0.05;
        LETTERS[ch].forEach((stroke) => {
          const points = stroke.map(([u, v]) => [x + u * size + wobble(), y + v * size + wobble()]);
          for (let i = 0; i < points.length - 1; i += 1) {
            const a = star(...points[i]);
            const b = star(...points[i + 1]);
            segments.push([a, b]);
            b.at = Math.min(b.at, segments.length - 1);
          }
        });
        x += size * 1.02;
      });
    });
    state.segments = segments;
    state.stars = stars;
  };

  const seedField = () => {
    const rand = seeded(31);
    const count = Math.round((state.W * state.H) / 3200);
    state.field = Array.from({ length: count }, () => ({
      x: rand() * state.W,
      y: rand() * state.H,
      size: 0.6 + rand() ** 3 * 1.6,
      alpha: 0.25 + 0.75 * rand() ** 2,
      at: 0.22 + rand() * 0.4, // when it appears, as the sky darkens
      speed: 0.5 + rand() * 2,
      phase: rand() * TAU,
    }));
  };

  const glow = (x, y, r, alpha) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${alpha})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };

  return {
    resize(W, H) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      Object.assign(state, { W, H, dpr });
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      seedField();
      layout();
    },
    /** The sky's brightness for a progress: white to black. */
    sky: (p) => Math.round(255 * (1 - smoothstep(0.02, 0.5, p))),
    draw(p, t) {
      const { W, H, field, segments, stars } = state;
      ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "#fff";

      for (const s of field) {
        const a = s.alpha * smoothstep(s.at, s.at + 0.08, p) * (0.6 + 0.4 * Math.sin(t * s.speed + s.phase));
        if (a < 0.01) continue;
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size / 2, 0, TAU);
        ctx.fill();
      }

      // The constellation draws itself, line by line.
      const drawn = smoothstep(0.48, 0.92, p) * segments.length;
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1;
      ctx.beginPath();
      segments.forEach(([a, b], i) => {
        const k = Math.min(1, drawn - i);
        if (k <= 0) return;
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k);
      });
      ctx.stroke();

      for (const s of stars) {
        const lit = smoothstep(s.at - 0.6, s.at + 0.4, drawn) * smoothstep(0.3, 0.5, p);
        if (lit < 0.01) continue;
        const twinkle = 0.75 + 0.25 * Math.sin(t * 2.2 + s.phase);
        ctx.globalAlpha = 1;
        glow(s.x, s.y, s.size * 6, 0.35 * lit * twinkle);
        ctx.globalAlpha = lit;
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * 0.7, 0, TAU);
        ctx.fill();
        if (s.spike) {
          const r = s.size * 4 * twinkle;
          ctx.globalAlpha = lit * 0.55;
          ctx.fillRect(s.x - r, s.y - 0.4, r * 2, 0.8);
          ctx.fillRect(s.x - 0.4, s.y - r, 0.8, r * 2);
        }
      }
      ctx.globalAlpha = 1;
    },
  };
};
