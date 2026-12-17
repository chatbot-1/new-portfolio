/**
 * The night sky behind the contact details. A few hundred stars twinkle, the
 * cursor is a small black hole that bends their light (the same point-lens
 * equation as the hero's galaxy), a meteor crosses now and then, and
 * `pulse(x, y)` sends a ripple through the stars.
 */
import { clamp } from "../../lib/canvas";

const TAU = Math.PI * 2;
const LENS = 30; // the cursor's Einstein radius, CSS px

export const createStarfield = (canvas, { reduced = false } = {}) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const state = {
    W: 0,
    H: 0,
    dpr: 1,
    stars: [],
    pointer: { x: -1e4, y: -1e4, inside: false },
    presence: 0,
    clock: 0,
    last: 0,
    running: false,
    frame: 0,
    meteor: null,
    meteorNext: 2 + Math.random() * 3,
    pulses: [],
  };

  const seed = () => {
    const count = Math.round((state.W * state.H) / 2100);
    state.stars = Array.from({ length: count }, () => {
      const v = Math.random() ** 3;
      return {
        x: Math.random(),
        y: Math.random(),
        size: 0.7 + v * 1.5,
        alpha: 0.22 + 0.78 * v,
        speed: 0.4 + Math.random() * 2.2,
        phase: Math.random() * TAU,
        spike: v > 0.92,
      };
    });
  };

  const draw = () => {
    const { W, H, pointer } = state;
    const t = state.clock;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#fff";
    const lens = reduced ? 0 : LENS * state.presence;

    for (const star of state.stars) {
      let x = star.x * W;
      let y = star.y * H;
      let mag = 1;
      // The cursor bends the starlight around itself into a ring.
      if (lens > 0.5) {
        const dx = x - pointer.x;
        const dy = y - pointer.y;
        const b = Math.hypot(dx, dy) || 0.001;
        const reach = (b + Math.sqrt(b * b + 4 * lens * lens)) / 2;
        x = pointer.x + (dx / b) * reach;
        y = pointer.y + (dy / b) * reach;
        const u = b / lens;
        mag = Math.min(3, (u * u + 2) / (2 * u * Math.sqrt(u * u + 4)) + 0.5);
      }
      for (const pulse of state.pulses) {
        const age = t - pulse.born;
        const ox = x - pulse.x;
        const oy = y - pulse.y;
        const rho = Math.hypot(ox, oy) || 1;
        const band = Math.exp(-(((rho - age * 650) / 70) ** 2)) * (1 - clamp(age / 2.2, 0, 1));
        x += (ox / rho) * Math.sin((rho - age * 650) * 0.08) * 10 * band;
        y += (oy / rho) * Math.sin((rho - age * 650) * 0.08) * 10 * band;
        mag *= 1 + 2 * band;
      }
      const twinkle = reduced ? 0.8 : 0.55 + 0.45 * Math.sin(t * star.speed + star.phase);
      ctx.globalAlpha = clamp(star.alpha * twinkle * mag, 0, 1);
      const r = star.size * Math.min(1.6, Math.sqrt(mag));
      ctx.beginPath();
      ctx.arc(x, y, r / 2, 0, TAU);
      ctx.fill();
      if (star.spike) {
        ctx.globalAlpha *= 0.45;
        ctx.fillRect(x - r * 3, y - 0.25, r * 6, 0.5);
        ctx.fillRect(x - 0.25, y - r * 3, 0.5, r * 6);
      }
    }

    // A meteor: a thin streak that brightens and burns out.
    const { meteor } = state;
    if (meteor) {
      const k = (t - meteor.born) / meteor.life;
      const head = Math.min(1, k * 1.25);
      const tail = Math.max(0, k * 1.25 - 0.35);
      const at = (s) => [meteor.x + Math.cos(meteor.angle) * meteor.length * s, meteor.y + Math.sin(meteor.angle) * meteor.length * s];
      const [hx, hy] = at(head);
      const [tx, ty] = at(tail);
      const trail = ctx.createLinearGradient(tx, ty, hx, hy);
      trail.addColorStop(0, "rgba(255,255,255,0)");
      trail.addColorStop(1, "rgba(255,255,255,1)");
      ctx.globalAlpha = Math.sin(Math.min(1, k) * Math.PI) * 0.85;
      ctx.strokeStyle = trail;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(hx, hy);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };

  const update = (dt) => {
    const t = state.clock;
    state.presence += ((state.pointer.inside ? 1 : 0) - state.presence) * (1 - Math.exp(-5 * dt));
    state.pulses = state.pulses.filter((pulse) => t - pulse.born < 2.2);
    if (state.meteor && t - state.meteor.born > state.meteor.life) state.meteor = null;
    if (!state.meteor && t > state.meteorNext) {
      state.meteor = {
        x: state.W * (0.15 + Math.random() * 0.75),
        y: state.H * Math.random() * 0.45,
        angle: Math.PI * (0.72 + Math.random() * 0.12),
        length: 160 + Math.random() * 220,
        born: t,
        life: 0.9 + Math.random() * 0.5,
      };
      state.meteorNext = t + 6 + Math.random() * 8;
    }
  };

  const tick = (now) => {
    if (!state.running) return;
    const dt = Math.min(0.05, (now - state.last) / 1000 || 0);
    state.last = now;
    state.clock += dt;
    update(dt);
    draw();
    state.frame = requestAnimationFrame(tick);
  };

  return {
    resize(W, H) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const reseed = Math.abs(W - state.W) > 40 || Math.abs(H - state.H) > 40;
      Object.assign(state, { W, H, dpr });
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      if (reseed || !state.stars.length) seed();
      draw();
    },
    start() {
      if (reduced || state.running) return;
      state.running = true;
      state.last = performance.now();
      state.frame = requestAnimationFrame(tick);
    },
    stop() {
      state.running = false;
      cancelAnimationFrame(state.frame);
    },
    pointer(x, y) {
      Object.assign(state.pointer, { x, y, inside: true });
    },
    leave() {
      state.pointer.inside = false;
    },
    pulse(x, y) {
      if (!reduced) state.pulses.push({ x, y, born: state.clock });
    },
    destroy() {
      state.running = false;
      cancelAnimationFrame(state.frame);
    },
  };
};
