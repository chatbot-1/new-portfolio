import { useEffect, useRef, useState } from "react";
import { setFont, clamp, easeInOutCubic } from "../../lib/canvas";
import { prefersReducedMotion } from "../../lib/hooks";
import { runCanvas } from "./runCanvas";

const LIMIT = 100;
const BURST = 500;
const WINDOW_MS = 10000;
const SPAWN_MS = 1400;
const GRID = 10;

const geometry = (W, H) => {
  const pad = Math.max(14, W * 0.03);
  const top = 40;
  const gateX = Math.round(W * 0.47);
  const gridLeft = gateX + Math.max(24, W * 0.07);
  const slot = Math.min((W - pad - gridLeft) / GRID, (H - top - pad) / GRID);
  const gridTop = top + (H - top - pad - slot * GRID) / 2;
  return { pad, top, gateX, gridLeft, gridTop, slot };
};

const slotCenter = (g, index) => ({
  x: g.gridLeft + (index % GRID) * g.slot + g.slot / 2,
  y: g.gridTop + Math.floor(index / GRID) * g.slot + g.slot / 2,
});

const RateLimitDemo = ({ compact = false }) => {
  const canvasRef = useRef(null);
  const admittedRef = useRef(null);
  const rejectedRef = useRef(null);
  const statusRef = useRef(null);
  const engineRef = useRef(null);
  const [sending, setSending] = useState(false);
  const [summary, setSummary] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current;
    const reduced = prefersReducedMotion();
    const s = {
      requests: [],
      burstStart: 0,
      spawned: BURST,
      windowStart: -Infinity,
      used: 0,
      filled: new Array(GRID * GRID).fill(false),
      admitted: 0,
      rejected: 0,
      flash: 0,
      clearStart: 0,
      last: performance.now(),
      shownStatus: "",
    };
    let geo = null;

    const writeStats = (now) => {
      admittedRef.current.textContent = s.admitted;
      rejectedRef.current.textContent = s.rejected;
      let status = "Limit: 100 requests per 10-second window";
      if (s.used > 0) {
        const left = Math.max(0, Math.ceil((s.windowStart + WINDOW_MS - now) / 1000));
        status = `Window resets in ${left} s`;
      }
      if (status !== s.shownStatus) {
        statusRef.current.textContent = status;
        s.shownStatus = status;
      }
    };

    const decide = (now) => {
      if (now - s.windowStart > WINDOW_MS) {
        s.windowStart = now;
        s.used = 0;
      }
      if (s.used < LIMIT) {
        s.used += 1;
        s.admitted += 1;
        return s.used - 1;
      }
      s.rejected += 1;
      return -1;
    };

    const finishBurst = () => {
      setSending(false);
      setSummary(`${s.admitted} requests admitted, ${s.rejected} rejected.`);
    };

    const fire = () => {
      if (s.spawned < BURST) return;
      const now = performance.now();
      if (reduced) {
        for (let i = 0; i < BURST; i += 1) {
          const slot = decide(now);
          if (slot >= 0) s.filled[slot] = true;
        }
        writeStats(now);
        finishBurst();
        runner.kick();
        return;
      }
      s.burstStart = now;
      s.spawned = 0;
      setSending(true);
      setSummary("");
      runner.kick();
    };

    const update = (now) => {
      const dt = Math.min(50, now - s.last) / 1000;
      s.last = now;
      if (!geo) return;

      while (s.spawned < BURST && now >= s.burstStart + (s.spawned * SPAWN_MS) / BURST) {
        const travel = 0.5 + Math.random() * 0.3;
        s.requests.push({
          x: -6,
          y: geo.top + 8 + Math.random() * (canvas.clientHeight - geo.top - geo.pad - 16),
          vx: (geo.gateX + 6) / travel,
          vy: 0,
          state: "fly",
          t0: now,
        });
        s.spawned += 1;
        if (s.spawned === BURST) setTimeout(finishBurst, 900);
      }

      s.requests = s.requests.filter((r) => {
        if (r.state === "fly") {
          r.x += r.vx * dt;
          if (r.x >= geo.gateX - 2) {
            const slot = decide(now);
            r.t0 = now;
            if (slot >= 0) {
              r.state = "in";
              r.slot = slot;
              r.fromX = geo.gateX;
              r.fromY = r.y;
            } else {
              r.state = "out";
              r.x = geo.gateX - 3;
              r.vx = -r.vx * (0.12 + Math.random() * 0.18);
              r.vy = (Math.random() - 0.65) * 260;
              s.flash = now;
            }
          }
          return true;
        }
        if (r.state === "in") {
          const p = clamp((now - r.t0) / 520, 0, 1);
          const e = easeInOutCubic(p);
          const to = slotCenter(geo, r.slot);
          r.x = r.fromX + (to.x - r.fromX) * e;
          r.y = r.fromY + (to.y - r.fromY) * e - Math.sin(Math.PI * e) * 18;
          r.p = e;
          if (p >= 1) {
            s.filled[r.slot] = true;
            return false;
          }
          return true;
        }
        r.vy += 900 * dt;
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        return now - r.t0 < 800;
      });

      // When the window lapses, empty the grid and reset the counters.
      if (s.used > 0 && now - s.windowStart > WINDOW_MS && !s.requests.some((r) => r.state === "in") && s.spawned >= BURST) {
        if (!s.clearStart) s.clearStart = now;
        if (now - s.clearStart > 450) {
          s.filled.fill(false);
          s.used = 0;
          s.admitted = 0;
          s.rejected = 0;
          s.clearStart = 0;
          s.windowStart = -Infinity;
          setSummary("Window reset.");
        }
      }
      writeStats(now);
    };

    const draw = (ctx, W, H, now) => {
      geo = geometry(W, H);
      const g = geo;
      ctx.clearRect(0, 0, W, H);

      // Labels
      setFont(ctx, 12, 500);
      ctx.fillStyle = "#8c8c8c";
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.fillText("Incoming requests", g.pad, 14);
      ctx.fillText(`Admitted (${LIMIT} slots)`, g.gridLeft, 14);

      // Gate
      const flash = clamp(1 - (now - s.flash) / 140, 0, 1);
      ctx.fillStyle = "#fff";
      const gateWidth = 2 + flash * 3;
      ctx.fillRect(g.gateX - gateWidth / 2, g.top, gateWidth, H - g.top - g.pad);
      if (flash > 0 || s.requests.some((r) => r.state === "out")) {
        ctx.fillStyle = "#8c8c8c";
        ctx.textAlign = "right";
        ctx.fillText("429 Too Many Requests", g.gateX - 10, H - g.pad - 14);
      }

      // Slots
      const clearFade = s.clearStart ? clamp(1 - (now - s.clearStart) / 450, 0, 1) : 1;
      const inset = Math.max(1.5, g.slot * 0.14);
      for (let i = 0; i < GRID * GRID; i += 1) {
        const x = g.gridLeft + (i % GRID) * g.slot + inset / 2;
        const y = g.gridTop + Math.floor(i / GRID) * g.slot + inset / 2;
        const size = g.slot - inset;
        if (s.filled[i]) {
          ctx.globalAlpha = clearFade;
          ctx.fillStyle = "#fff";
          ctx.fillRect(x, y, size, size);
          ctx.globalAlpha = 1;
        } else {
          ctx.strokeStyle = "#333";
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
        }
      }

      // Requests
      s.requests.forEach((r) => {
        if (r.state === "fly") {
          ctx.fillStyle = "#555";
          ctx.fillRect(r.x - 14, r.y - 0.5, 12, 1);
          ctx.fillStyle = "#fff";
          ctx.fillRect(r.x - 2, r.y - 2, 4, 4);
        } else if (r.state === "in") {
          const size = 4 + (g.slot - inset - 4) * r.p;
          ctx.fillStyle = "#fff";
          ctx.fillRect(r.x - size / 2, r.y - size / 2, size, size);
        } else {
          ctx.globalAlpha = clamp(1 - (now - r.t0) / 800, 0, 1);
          ctx.strokeStyle = "#bdbdbd";
          ctx.strokeRect(r.x - 2, r.y - 2, 4, 4);
          ctx.globalAlpha = 1;
        }
      });
    };

    const runner = runCanvas(canvas, {
      update,
      draw,
      isAnimating: () => s.requests.length > 0 || s.spawned < BURST || s.used > 0 || s.clearStart > 0,
      onFirstVisible: () => {
        if (!reduced) setTimeout(fire, 350);
      },
    });
    engineRef.current = { fire };
    writeStats(performance.now());

    return () => runner.destroy();
  }, []);

  return (
    <figure className={`demo${compact ? " is-compact" : ""}`}>
      <div className="demo-screen">
        <canvas
          ref={canvasRef}
          className="demo-canvas"
          role="img"
          aria-label="Animation: a burst of 500 requests reaches the rate limiter; 100 are admitted into the grid and the rest are rejected with HTTP 429."
        />
      </div>
      <figcaption className="demo-panel">
        <div className="demo-readouts">
          <p><span>Admitted</span><strong ref={admittedRef}>0</strong></p>
          <p><span>Rejected</span><strong ref={rejectedRef}>0</strong></p>
        </div>
        <p className="demo-status" ref={statusRef} />
        <button type="button" className="button button-small" onClick={() => engineRef.current?.fire()} disabled={sending}>
          Send 500 requests
        </button>
        <p className="visually-hidden" aria-live="polite">{summary}</p>
      </figcaption>
    </figure>
  );
};

export default RateLimitDemo;
