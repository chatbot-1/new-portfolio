import { useEffect, useRef } from "react";
import mapUrl from "../../assets/portrait-dots.png";
import { clamp, easeInOutCubic } from "../../lib/canvas";
import { prefersReducedMotion } from "../../lib/hooks";
import { runCanvas } from "../demos/runCanvas";
import "./portrait.css";

/*
 * The About portrait, drawn as a halftone of dots. The picture is a tiny
 * level map (portrait-dots.png, 90 × 120): 0 is background, and 1–6 are
 * brightness steps of the figure. Each grid cell samples it and becomes a
 * dot sized by brightness; background cells stay as dim, unlit dots.
 *
 * The dots gather out of noise the first time the portrait is seen. After
 * that the pointer pushes them aside like a lens, and they spring home.
 */

const MAP_W = 90;
const MAP_H = 120;
const LEVELS = 6;
const COLS = 60;           // dots across, whatever the box size
const FORM_MS = 1700;
const RADIUS = 64;         // pointer reach, in CSS px
const PUSH = 1.5;
const SPRING = 0.075;
const DAMPING = 0.8;
const FOCUS_Y = 0.3;       // like object-position: 50% 30%

const shades = Array.from({ length: LEVELS + 1 }, (_, level) => {
  if (level === 0) return "#262626";
  const v = level / LEVELS;
  const g = Math.round(70 + 185 * v);
  return `rgb(${g}, ${g}, ${g})`;
});

const loadLevels = () => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => {
    const off = document.createElement("canvas");
    off.width = MAP_W;
    off.height = MAP_H;
    const ctx = off.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, MAP_W, MAP_H);
    const levels = new Float32Array(MAP_W * MAP_H);
    for (let i = 0; i < levels.length; i += 1) {
      levels[i] = Math.round((data[i * 4] / 255) * LEVELS) / LEVELS;
    }
    resolve(levels);
  };
  img.onerror = reject;
  img.src = mapUrl;
});

/** Bilinear sample of the level map, 0–1; outside the map is background. */
const sample = (levels, u, v) => {
  if (u < 0 || v < 0 || u > MAP_W - 1 || v > MAP_H - 1) return 0;
  const x0 = Math.floor(u);
  const y0 = Math.floor(v);
  const x1 = Math.min(MAP_W - 1, x0 + 1);
  const y1 = Math.min(MAP_H - 1, y0 + 1);
  const fx = u - x0;
  const fy = v - y0;
  const at = (x, y) => levels[y * MAP_W + x];
  const top = at(x0, y0) + (at(x1, y0) - at(x0, y0)) * fx;
  const bottom = at(x0, y1) + (at(x1, y1) - at(x0, y1)) * fx;
  return top + (bottom - top) * fy;
};

const DotPortrait = ({ label = "Atul Singh, drawn in dots" }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const reduced = prefersReducedMotion();
    const s = {
      levels: null,
      dots: [],
      W: 0,
      H: 0,
      pitch: 6,
      progress: reduced ? 1 : 0,
      target: reduced ? 1 : 0,
      last: performance.now(),
      pointer: null,      // { x, y } while the pointer is over the portrait
      moving: false,      // some dot is still away from home
    };

    const layout = () => {
      if (!s.levels || !s.W || !s.H) return;
      const { W, H } = s;
      const pitch = W / COLS;
      const rows = Math.ceil(H / pitch);
      const scale = Math.max(W / MAP_W, H / MAP_H);
      const ox = (W - MAP_W * scale) / 2;
      const oy = (H - MAP_H * scale) * FOCUS_Y;
      const dots = [];
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
          const hx = (c + 0.5) * pitch;
          const hy = (r + 0.5) * pitch;
          const v = sample(s.levels, (hx - ox) / scale - 0.5, (hy - oy) / scale - 0.5);
          const level = v < 0.5 / LEVELS ? 0 : clamp(Math.round(v * LEVELS), 1, LEVELS);
          dots.push({
            hx, hy, level,
            x: hx, y: hy, vx: 0, vy: 0,
            // Where the dot starts before the portrait gathers.
            nx: Math.random() * W,
            ny: Math.random() * H,
            delay: Math.random() * 0.35 + (level ? 0 : 0.15),
          });
        }
      }
      s.pitch = pitch;
      s.dots = dots;
    };

    const update = (now) => {
      const dt = Math.min(50, now - s.last);
      s.last = now;
      if (!s.dots.length) return;
      if (s.progress < s.target) {
        s.progress = Math.min(s.target, s.progress + dt / FORM_MS);
        return;
      }
      if (s.progress < 1) return;

      // Spring physics: the pointer pushes dots out, the spring pulls them home.
      const p = s.pointer;
      const step = dt / 16.67;
      let moving = false;
      for (const dot of s.dots) {
        let ax = (dot.hx - dot.x) * SPRING;
        let ay = (dot.hy - dot.y) * SPRING;
        if (p) {
          const dx = dot.x - p.x;
          const dy = dot.y - p.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < RADIUS * RADIUS && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const f = (1 - d / RADIUS) ** 2 * PUSH;
            ax += (dx / d) * f;
            ay += (dy / d) * f;
          }
        }
        dot.vx = (dot.vx + ax * step) * DAMPING;
        dot.vy = (dot.vy + ay * step) * DAMPING;
        dot.x += dot.vx * step;
        dot.y += dot.vy * step;
        if (!moving && (Math.abs(dot.vx) > 0.02 || Math.abs(dot.vy) > 0.02
          || Math.abs(dot.hx - dot.x) > 0.05 || Math.abs(dot.hy - dot.y) > 0.05)) {
          moving = true;
        }
      }
      s.moving = moving;
      if (!moving && !p) {
        for (const dot of s.dots) {
          dot.x = dot.hx;
          dot.y = dot.hy;
          dot.vx = 0;
          dot.vy = 0;
        }
      }
    };

    const draw = (ctx, W, H) => {
      ctx.clearRect(0, 0, W, H);
      if (!s.dots.length) return;
      const base = s.pitch * 0.5;
      const forming = s.progress < 1;
      const p = s.pointer;
      // One path per shade keeps the fill calls to seven a frame.
      for (let level = 0; level <= LEVELS; level += 1) {
        ctx.beginPath();
        for (const dot of s.dots) {
          if (dot.level !== level) continue;
          let x = dot.x;
          let y = dot.y;
          if (forming) {
            const t = easeInOutCubic(clamp((s.progress - dot.delay) / 0.6, 0, 1));
            x = dot.nx + (dot.hx - dot.nx) * t;
            y = dot.ny + (dot.hy - dot.ny) * t;
          }
          let r = level === 0
            ? base * 0.28
            : base * (0.14 + 0.92 * (level / LEVELS) ** 0.8);
          // A lens: dots near the pointer swell a little.
          if (p && !forming) {
            const d = Math.hypot(x - p.x, y - p.y);
            if (d < RADIUS) r *= 1 + 0.55 * (1 - d / RADIUS) ** 2;
          }
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r, 0, Math.PI * 2);
        }
        ctx.fillStyle = shades[level];
        ctx.fill();
      }
    };

    const runner = runCanvas(canvas, {
      update,
      draw,
      onResize: ({ width, height }) => {
        s.W = width;
        s.H = height;
        layout();
      },
      isAnimating: () => s.progress !== s.target || s.moving,
      onFirstVisible: () => {
        s.target = 1;
        s.last = performance.now();
        runner.kick();
      },
    });

    let cancelled = false;
    loadLevels()
      .then((levels) => {
        if (cancelled) return;
        s.levels = levels;
        s.W = canvas.offsetWidth;
        s.H = canvas.offsetHeight;
        layout();
        runner.kick();
      })
      .catch(() => { /* the card keeps its plain background */ });

    if (reduced) {
      return () => {
        cancelled = true;
        runner.destroy();
      };
    }

    // Pointer position in the canvas's own (unscaled) pixels: the card may
    // still be scaling in while the pointer moves over it.
    const toLocal = (event) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (event.clientX - rect.left) * (s.W / rect.width),
        y: (event.clientY - rect.top) * (s.H / rect.height),
      };
    };
    const onMove = (event) => {
      s.pointer = toLocal(event);
      s.moving = true;
      runner.kick();
    };
    const onLeave = () => {
      s.pointer = null;
      s.moving = true;
      runner.kick();
    };
    // A tap or click sends a ripple out from the point.
    const onDown = (event) => {
      if (s.progress < 1) return;
      const p = toLocal(event);
      for (const dot of s.dots) {
        const dx = dot.x - p.x;
        const dy = dot.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        const f = Math.max(0, 1 - d / (RADIUS * 2.2)) * 9;
        dot.vx += (dx / d) * f;
        dot.vy += (dy / d) * f;
      }
      s.moving = true;
      runner.kick();
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("pointercancel", onLeave);
    canvas.addEventListener("pointerdown", onDown);

    return () => {
      cancelled = true;
      runner.destroy();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("pointercancel", onLeave);
      canvas.removeEventListener("pointerdown", onDown);
    };
  }, []);

  return <canvas ref={canvasRef} className="dot-portrait" role="img" aria-label={label} />;
};

export default DotPortrait;
