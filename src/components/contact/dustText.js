/**
 * Redraws a block of text as white dust, exactly where the browser laid it
 * out. The real text stays in the page, transparent, for reading, selecting
 * and clicking; this canvas sits over it.
 *
 * The cursor parts the dust like a hand through smoke and it settles back.
 * `transmit()` lifts it all up out of view, letter by letter, and lets it fall
 * back into place: the email address being sent off into the sky.
 *
 * It only animates while something is moving; at rest it draws nothing new.
 */
const REACH = 90; // how far the cursor's push reaches, CSS px

export const createDustText = (canvas, target) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const state = {
    W: 1,
    H: 1,
    dpr: 1,
    home: new Float32Array(0), // x, y per grain
    pos: new Float32Array(0),
    vel: new Float32Array(0),
    seed: new Float32Array(0),
    count: 0,
    pointer: { x: -1e4, y: -1e4, inside: false },
    sentAt: -1e9,
    frame: 0,
    last: 0,
    running: false,
  };

  /** Draws the target's characters onto a scratch canvas and keeps every lit grain. */
  const sample = () => {
    const box = canvas.getBoundingClientRect();
    const W = Math.max(1, Math.round(box.width));
    const H = Math.max(1, Math.round(box.height));
    const scratch = document.createElement("canvas");
    scratch.width = W;
    scratch.height = H;
    const sctx = scratch.getContext("2d", { willReadFrequently: true });
    const style = getComputedStyle(target);
    const size = parseFloat(style.fontSize) || 16;
    sctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    sctx.fillStyle = "#fff";
    sctx.textBaseline = "alphabetic";
    const metrics = sctx.measureText("M");
    const ascent = metrics.fontBoundingBoxAscent ?? size * 0.8;
    const descent = metrics.fontBoundingBoxDescent ?? size * 0.2;

    // Each character goes exactly where the browser put it.
    const range = document.createRange();
    const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (let i = 0; i < node.length; i += 1) {
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const r = range.getBoundingClientRect();
        if (!r.width) continue;
        const baseline = r.top - box.top + ascent + (r.height - ascent - descent) / 2;
        sctx.fillText(node.data[i], r.left - box.left, baseline);
      }
    }

    // Fine grains, so the address reads as smooth dust rather than crumbs.
    const step = Math.max(2, Math.round(size / 60));
    const { data } = sctx.getImageData(0, 0, W, H);
    const grains = [];
    for (let y = 0; y < H; y += step) {
      for (let x = 0; x < W; x += step) {
        if (data[(y * W + x) * 4 + 3] > 120) grains.push(x + (Math.random() - 0.5) * step * 0.5, y + (Math.random() - 0.5) * step * 0.5);
      }
    }
    const count = grains.length / 2;
    state.home = Float32Array.from(grains);
    state.pos = Float32Array.from(grains);
    state.vel = new Float32Array(grains.length);
    state.seed = Float32Array.from({ length: count }, () => Math.random());
    state.count = count;
    state.grain = Math.max(1.5, step * 0.85);
  };

  const draw = () => {
    const { W, H, dpr, pos, count, seed } = state;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#fff";
    const since = (performance.now() - state.sentAt) / 1000;
    const size = state.grain;
    for (let i = 0; i < count; i += 1) {
      const x = pos[i * 2];
      const y = pos[i * 2 + 1];
      // Grains that are out of place glow a little less.
      const dx = x - state.home[i * 2];
      const dy = y - state.home[i * 2 + 1];
      const off = Math.min(1, Math.hypot(dx, dy) / 60);
      // Fade out toward the top edge as grains lift off.
      ctx.globalAlpha = (1 - 0.55 * off) * (since < 2.4 ? 0.75 + 0.25 * seed[i] : 0.85 + 0.15 * seed[i]) * Math.min(1, Math.max(0, y / 160));
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  };

  /** Moves every grain; returns how far the furthest one still is from home. */
  const step = (dt) => {
    const { pos, vel, home, count, seed, pointer, W } = state;
    const since = (performance.now() - state.sentAt) / 1000;
    let furthest = 0;
    for (let i = 0; i < count; i += 1) {
      const ix = i * 2;
      const iy = ix + 1;
      let hx = home[ix];
      let hy = home[iy];

      // Transmission: each grain is lifted out of view in turn, then falls home.
      const delay = (hx / W) * 0.45 + seed[i] * 0.15;
      const s = since - delay;
      if (s > 0 && s < 1.9) {
        const lift = s < 0.55 ? (s / 0.55) ** 2 : 1 - ((s - 0.55) / 1.35) ** 0.5;
        hy -= lift * (hy + 200 + seed[i] * 300);
        hx += Math.sin(seed[i] * 40 + s * 3) * 14 * lift;
      }

      let ax = (hx - pos[ix]) * 60;
      let ay = (hy - pos[iy]) * 60;
      if (pointer.inside) {
        const dx = pos[ix] - pointer.x;
        const dy = pos[iy] - pointer.y;
        const d = Math.hypot(dx, dy);
        if (d < REACH && d > 0.01) {
          const push = (1 - d / REACH) ** 2 * 9000;
          ax += (dx / d) * push - (dy / d) * push * 0.6;
          ay += (dy / d) * push + (dx / d) * push * 0.6;
        }
      }
      vel[ix] = (vel[ix] + ax * dt) * Math.exp(-9 * dt);
      vel[iy] = (vel[iy] + ay * dt) * Math.exp(-9 * dt);
      pos[ix] += vel[ix] * dt;
      pos[iy] += vel[iy] * dt;
      furthest = Math.max(furthest, Math.abs(pos[ix] - home[ix]) + Math.abs(pos[iy] - home[iy]));
    }
    return furthest;
  };

  const tick = (now) => {
    const dt = Math.min(0.033, (now - state.last) / 1000 || 0.016);
    state.last = now;
    const furthest = step(dt);
    draw();
    const busy = state.pointer.inside || furthest > 0.2 || (now - state.sentAt) / 1000 < 2.6;
    if (busy) state.frame = requestAnimationFrame(tick);
    else state.running = false;
  };

  const wake = () => {
    if (state.running || !state.count) return;
    state.running = true;
    state.last = performance.now();
    state.frame = requestAnimationFrame(tick);
  };

  return {
    /** Re-reads the text's layout; call after it changes size or its font loads. */
    resize() {
      const box = canvas.getBoundingClientRect();
      state.dpr = Math.min(window.devicePixelRatio || 1, 2);
      state.W = box.width;
      state.H = box.height;
      canvas.width = Math.round(box.width * state.dpr);
      canvas.height = Math.round(box.height * state.dpr);
      sample();
      draw();
    },
    pointer(x, y) {
      Object.assign(state.pointer, { x, y, inside: true });
      wake();
    },
    leave() {
      state.pointer.inside = false;
    },
    transmit() {
      state.sentAt = performance.now();
      wake();
    },
    destroy() {
      cancelAnimationFrame(state.frame);
      state.running = false;
    },
  };
};
