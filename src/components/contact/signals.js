/**
 * A live signal for each contact link: a line of dots that drifts quietly
 * until its row is hovered or focused, then tunes in, rising into a clear
 * wave. Each link has its own wave. One canvas draws them all, over the list,
 * in difference blending so the dots turn black on a lit row.
 */
const GAP = 5; // px between dots

export const createSignals = (canvas, list) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const cells = [...list.querySelectorAll(".contact-link-wave")];
  const waves = cells.map((_, i) => ({
    f1: 0.045 + 0.02 * ((i * 37) % 7) / 7,
    f2: 0.11 + 0.05 * ((i * 53) % 5) / 5,
    s1: 1.6 + (i % 3) * 0.5,
    s2: -2.3 - (i % 2) * 0.8,
    level: 0.12,
  }));
  let active = -1;
  let frame = 0;
  let running = false;
  let last = 0;
  let W = 1;
  let H = 1;
  let dpr = 1;

  const draw = (t) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#fff";
    const box = canvas.getBoundingClientRect();
    cells.forEach((cell, i) => {
      const r = cell.getBoundingClientRect();
      if (!r.width) return;
      const wave = waves[i];
      const left = r.left - box.left;
      const mid = r.top - box.top + r.height / 2;
      const n = Math.floor(r.width / GAP);
      for (let k = 0; k <= n; k += 1) {
        const x = k * GAP;
        const edge = Math.sin((k / n) * Math.PI) ** 0.8; // quiet at both ends
        const y = (0.6 * Math.sin(x * wave.f1 + t * wave.s1) + 0.4 * Math.sin(x * wave.f2 + t * wave.s2)) * edge;
        ctx.globalAlpha = 0.35 + 0.65 * wave.level;
        ctx.fillRect(left + x - 1, mid + y * r.height * 0.42 * wave.level - 1, 2, 2);
      }
    });
    ctx.globalAlpha = 1;
  };

  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    waves.forEach((wave, i) => {
      const target = i === active ? 1 : 0.12;
      wave.level += (target - wave.level) * (1 - Math.exp(-(i === active ? 7 : 3) * dt));
    });
    draw(now / 1000);
    frame = requestAnimationFrame(tick);
  };

  return {
    resize() {
      const box = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = box.width;
      H = box.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      draw(performance.now() / 1000);
    },
    /** Which row is tuned in, or -1 for none. */
    focus(index) {
      active = index;
    },
    start() {
      if (running) return;
      running = true;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      cancelAnimationFrame(frame);
    },
  };
};
