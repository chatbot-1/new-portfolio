/**
 * Photos that develop out of halftone dots, in the same dot language as the
 * hero. Each print samples its photo into a grid of dots once. `develop(0..1)`
 * draws the dots drifting in from scattered positions and gathering into a
 * halftone, which then gives way to the photo. `touch(x, y)` breaks the photo
 * back into dots around the cursor.
 *
 * If the photo can't be read (no CORS), the print simply fades in.
 */
import { clamp, smoothstep } from "../../lib/canvas";

const CELL = 6; // CSS px between dot centres
const SPILL = 64; // scattered dots may drift this far outside the frame
const TAU = Math.PI * 2;

export const createPrint = (button) => {
  const img = button.querySelector("img");
  const canvas = button.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const state = {
    w: 0,
    h: 0,
    dpr: 1,
    cols: 0,
    rows: 0,
    lum: null,
    scatter: null,
    seed: null,
    readable: true,
    dev: -1,
    touch: { x: 0, y: 0, inside: false, strength: 0 },
    frame: 0,
    last: 0,
  };

  const sample = () => {
    if (!img.complete || !img.naturalWidth || !state.w) return;
    const cols = Math.max(4, Math.round(state.w / CELL));
    const rows = Math.max(3, Math.round(state.h / CELL));
    const probe = document.createElement("canvas");
    probe.width = cols;
    probe.height = rows;
    const pctx = probe.getContext("2d", { willReadFrequently: true });
    let pixels;
    try {
      pctx.drawImage(img, 0, 0, cols, rows);
      pixels = pctx.getImageData(0, 0, cols, rows).data;
    } catch {
      state.readable = false; // a tainted canvas: fall back to a plain fade
      return;
    }
    const lum = new Float32Array(cols * rows);
    const scatter = new Float32Array(cols * rows * 2);
    const seed = new Float32Array(cols * rows);
    for (let i = 0; i < cols * rows; i += 1) {
      lum[i] = (pixels[i * 4] * 0.299 + pixels[i * 4 + 1] * 0.587 + pixels[i * 4 + 2] * 0.114) / 255;
      const a = Math.random() * TAU;
      const reach = 30 + Math.random() * 140;
      scatter[i * 2] = Math.cos(a) * reach;
      scatter[i * 2 + 1] = Math.sin(a) * reach * 0.6 - 20;
      seed[i] = Math.random() * TAU;
    }
    Object.assign(state, { cols, rows, lum, scatter, seed });
  };

  /** Adds one dot per cell to the current path; `place` may move it. */
  const dots = (place, filter, scale = 1) => {
    const { cols, rows, lum } = state;
    const cw = state.w / cols;
    const ch = state.h / rows;
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const i = y * cols + x;
        const r = Math.min(cw, ch) * 0.5 * Math.sqrt(1 - lum[i]) * 0.95 * scale;
        if (r < 0.3) continue;
        const hx = SPILL + (x + 0.5) * cw;
        const hy = SPILL + (y + 0.5) * ch;
        if (filter && !filter(hx, hy)) continue;
        const [px, py] = place(hx, hy, i);
        ctx.moveTo(px + r, py);
        ctx.arc(px, py, r, 0, TAU);
      }
    }
  };

  const draw = (now = performance.now()) => {
    const { w, h, dev, touch } = state;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, w + SPILL * 2, h + SPILL * 2);
    const show = smoothstep(0.55, 1, dev);
    if (!state.lum) {
      img.style.opacity = String(state.readable ? show : smoothstep(0.2, 0.9, dev));
      return;
    }
    ctx.fillStyle = "#000";

    // Touched: the canvas takes over the photo and opens a hole of dots in it.
    if (touch.strength > 0.01 && dev > 0.9) {
      img.style.opacity = "0";
      const radius = Math.min(w, h) * 0.32 * (0.6 + 0.4 * touch.strength);
      const cx = SPILL + touch.x;
      const cy = SPILL + touch.y;
      ctx.globalAlpha = show;
      ctx.drawImage(img, SPILL, SPILL, w, h);
      ctx.globalCompositeOperation = "destination-out";
      const hole = ctx.createRadialGradient(cx, cy, radius * 0.25, cx, cy, radius);
      hole.addColorStop(0, `rgba(0,0,0,${touch.strength})`);
      hole.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = hole;
      ctx.fillRect(SPILL, SPILL, w, h);
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#000";
      const t = now / 1000;
      const near = (x, y) => (x - cx) ** 2 + (y - cy) ** 2 < radius * radius;
      ctx.globalAlpha = touch.strength;
      ctx.beginPath();
      dots((x, y, i) => {
        const dx = x - cx;
        const dy = y - cy;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const k = 1 - d / radius;
        const swirl = Math.sin(t * 2 + state.seed[i]) * 3 * k;
        return [x + (dx / d) * k * 7 - (dy / d) * swirl, y + (dy / d) * k * 7 + (dx / d) * swirl];
      }, near);
      ctx.fill();
      ctx.globalAlpha = 1;
      return;
    }

    img.style.opacity = String(show);
    const alpha = (1 - smoothstep(0.75, 1, dev)) * smoothstep(0, 0.3, dev);
    if (alpha < 0.004) return;
    const spread = (1 - smoothstep(0, 0.7, dev)) ** 2;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    // Scattered, the dots are fine dust; they swell as they settle into place.
    dots((x, y, i) => [x + state.scatter[i * 2] * spread, y + state.scatter[i * 2 + 1] * spread], null, 1 - 0.6 * spread);
    ctx.fill();
    ctx.globalAlpha = 1;
  };

  // The touch eases in and out on its own little loop.
  const tick = (now) => {
    const dt = Math.min(0.05, (now - state.last) / 1000 || 0);
    state.last = now;
    const { touch } = state;
    const target = touch.inside ? 1 : 0;
    touch.strength += (target - touch.strength) * (1 - Math.exp(-(touch.inside ? 7 : 4) * dt));
    if (!touch.inside && touch.strength < 0.01) touch.strength = 0;
    draw(now);
    state.frame = touch.strength > 0 || touch.inside ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => {
    if (state.frame) return;
    state.last = performance.now();
    state.frame = requestAnimationFrame(tick);
  };

  const onLoad = () => {
    sample();
    draw();
  };
  if (img.complete) sample();
  else img.addEventListener("load", onLoad);

  return {
    rect: () => button.getBoundingClientRect(),
    measure() {
      const w = button.clientWidth;
      const h = button.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w === state.w && h === state.h && dpr === state.dpr) return;
      Object.assign(state, { w, h, dpr });
      canvas.width = Math.round((w + SPILL * 2) * dpr);
      canvas.height = Math.round((h + SPILL * 2) * dpr);
      canvas.style.width = `${w + SPILL * 2}px`;
      canvas.style.height = `${h + SPILL * 2}px`;
      sample();
      draw();
    },
    develop(amount) {
      const dev = clamp(amount, 0, 1);
      if (Math.abs(dev - state.dev) < 0.002) return;
      state.dev = dev;
      if (!state.frame) draw();
    },
    touch(x, y) {
      Object.assign(state.touch, { x, y, inside: true });
      if (state.lum) wake();
    },
    release() {
      state.touch.inside = false;
      if (state.lum) wake();
    },
    destroy() {
      cancelAnimationFrame(state.frame);
      img.removeEventListener("load", onLoad);
    },
  };
};
