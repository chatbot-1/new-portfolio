import { useEffect, useRef } from "react";
import { clamp, easeInOutCubic } from "../lib/canvas";
import { prefersReducedMotion } from "../lib/hooks";
import { runCanvas } from "./demos/runCanvas";

const STEP = 7; // grid spacing for the formed shapes, in CSS px
const DOT = 3;
const FORM_MS = 1500;
const SCATTER_MS = 420;

/*
 * Each shape returns grid cells [col, row] on a cols × rows grid.
 * Checkerboard fills ((c + r) % 2) are 1-bit "grey", like the hero dither.
 */
const shapes = {
  // A product window: frame, title bar, and dithered content blocks.
  build(cols, rows) {
    const cells = [];
    const w = Math.min(cols - 2, Math.round(rows * 2.1));
    const left = Math.round((cols - w) / 2);
    const top = 0;
    const bottom = rows - 1;
    const right = left + w - 1;
    for (let c = left; c <= right; c += 1) {
      for (let r = top; r <= bottom; r += 1) {
        const edge = c === left || c === right || r === top || r === bottom;
        const bar = r <= top + 2;
        const heroBlock = r >= top + 5 && r <= top + 9 && c >= left + 3 && c <= right - 3;
        const half = left + Math.floor(w / 2);
        const cardA = r >= top + 12 && r <= bottom - 3 && c >= left + 3 && c <= half - 2;
        const cardB = r >= top + 12 && r <= bottom - 3 && c >= half + 1 && c <= right - 3;
        const buttons = r === top + 1 && (c === left + 2 || c === left + 4 || c === left + 6);
        if (buttons) continue;
        if (edge || bar || heroBlock) cells.push([c, r]);
        else if ((cardA || cardB) && (c + r) % 2 === 0) cells.push([c, r]);
      }
    }
    return cells;
  },

  // A clean wave pulled out of noise; a few stray dots stay behind.
  signal(cols, rows) {
    const cells = [];
    const mid = (rows - 1) / 2;
    for (let c = 0; c < cols; c += 1) {
      const t = c / (cols - 1);
      const y = mid + Math.sin(t * Math.PI * 3.2 + 0.4) * (rows * 0.36) * (0.35 + 0.65 * Math.sin(t * Math.PI));
      const r = Math.round(y);
      cells.push([c, r], [c, r + 1]);
    }
    for (let k = 0; k < Math.round(cols * 0.35); k += 1) {
      cells.push([Math.floor(Math.random() * cols), Math.floor(Math.random() * rows)]);
    }
    return cells;
  },

  // A distribution of outcomes: dithered body, solid tail past the threshold.
  risk(cols, rows) {
    const cells = [];
    const mean = cols * 0.55;
    const sd = cols * 0.17;
    const threshold = Math.round(cols * 0.28);
    for (let c = 0; c < cols; c += 1) {
      const height = Math.round((rows - 2) * Math.exp(-((c - mean) ** 2) / (2 * sd * sd)));
      for (let k = 0; k < height; k += 1) {
        const r = rows - 1 - k;
        if (c < threshold || (c + r) % 2 === 0) cells.push([c, r]);
      }
    }
    for (let r = 0; r < rows; r += 2) cells.push([threshold, r]);
    return cells;
  },
};

const PracticeArt = ({ shape, label }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const reduced = prefersReducedMotion();
    const s = { dots: [], progress: reduced ? 1 : 0, target: reduced ? 1 : 0, last: performance.now(), W: 0, H: 0 };

    const scatter = () => {
      s.dots.forEach((dot) => {
        dot.nx = Math.random() * (s.W - DOT);
        dot.ny = Math.random() * (s.H - DOT);
        dot.delay = Math.random() * 0.4;
      });
    };

    const layout = ({ width: W, height: H }) => {
      s.W = W;
      s.H = H;
      const cols = Math.floor((W - DOT) / STEP) + 1;
      const rows = Math.floor((H - DOT) / STEP) + 1;
      const offsetX = (W - DOT - (cols - 1) * STEP) / 2;
      const offsetY = (H - DOT - (rows - 1) * STEP) / 2;
      const cells = shapes[shape](cols, rows);
      s.dots = cells.map(([c, r]) => ({ fx: offsetX + c * STEP, fy: offsetY + r * STEP }));
      scatter();
    };

    const update = (now) => {
      const dt = Math.min(50, now - s.last);
      s.last = now;
      if (s.progress < s.target) s.progress = Math.min(s.target, s.progress + dt / FORM_MS);
      if (s.progress > s.target) {
        s.progress = Math.max(s.target, s.progress - dt / SCATTER_MS);
        // Fully scattered: reshuffle the noise and resolve again.
        if (s.progress === 0) {
          scatter();
          s.target = 1;
        }
      }
    };

    const draw = (ctx, W, H) => {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = getComputedStyle(canvas).color;
      s.dots.forEach((dot) => {
        const local = s.target === 1
          ? easeInOutCubic(clamp((s.progress - dot.delay) / 0.6, 0, 1))
          : easeInOutCubic(s.progress);
        const x = dot.nx + (dot.fx - dot.nx) * local;
        const y = dot.ny + (dot.fy - dot.ny) * local;
        ctx.fillRect(Math.round(x), Math.round(y), DOT, DOT);
      });
    };

    const runner = runCanvas(canvas, {
      update,
      draw,
      onResize: layout,
      isAnimating: () => s.progress !== s.target,
      onFirstVisible: () => {
        s.target = 1;
        runner.kick();
      },
    });
    layout(canvas.getBoundingClientRect());

    // Hovering or focusing the practice re-runs the noise → signal pass.
    const card = canvas.closest("[data-practice]");
    const replay = () => {
      if (reduced || s.progress < 1) return;
      s.target = 0;
      runner.kick();
    };
    card?.addEventListener("pointerenter", replay);
    card?.addEventListener("focusin", replay);

    return () => {
      runner.destroy();
      card?.removeEventListener("pointerenter", replay);
      card?.removeEventListener("focusin", replay);
    };
  }, [shape]);

  return <canvas ref={canvasRef} className="practice-canvas" role="img" aria-label={label} />;
};

export default PracticeArt;
