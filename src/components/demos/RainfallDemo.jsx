import { useEffect, useRef, useState } from "react";
import { setFont, clamp, easeInOutCubic, gaussian } from "../../lib/canvas";
import { prefersReducedMotion } from "../../lib/hooks";
import { runCanvas } from "./runCanvas";

const TOTAL = 100000;
const RUN_MS = 6500;
const BINS = 36;
const DEFAULT_TRIGGER = 0.36;

// An illustrative season-rainfall index on a 0–1 scale: right-skewed, like
// monsoon totals. It stands in for the fitted model in the real project.
const sampleSeason = () => {
  for (;;) {
    const v = Math.exp(Math.log(0.46) + 0.3 * gaussian());
    if (v < 1) return v;
  }
};

const expectedPeak = (() => {
  const bins = new Float64Array(BINS);
  const n = 60000;
  for (let i = 0; i < n; i += 1) bins[Math.floor(sampleSeason() * BINS)] += 1;
  return Math.max(...bins) / n;
})();

const RainfallDemo = ({ compact = false }) => {
  const canvasRef = useRef(null);
  const countRef = useRef(null);
  const chanceRef = useRef(null);
  const engineRef = useRef(null);
  const [trigger, setTrigger] = useState(DEFAULT_TRIGGER);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const reduced = prefersReducedMotion();
    const s = {
      counts: new Float64Array(BINS),
      below: 0,
      n: 0,
      runStart: 0,
      running: false,
      drops: [],
      trigger: DEFAULT_TRIGGER,
      last: performance.now(),
    };
    let area = null;

    const writeStats = () => {
      countRef.current.textContent = Math.round(s.n).toLocaleString("en-US");
      const below = s.counts.reduce((sum, count, b) => sum + ((b + 0.5) / BINS < s.trigger ? count : 0), 0);
      chanceRef.current.textContent = s.n ? `${((below / s.n) * 100).toFixed(1)}%` : "–";
    };

    const addSamples = (count) => {
      for (let i = 0; i < count; i += 1) s.counts[Math.floor(sampleSeason() * BINS)] += 1;
      s.n += count;
    };

    const run = () => {
      s.counts.fill(0);
      s.n = 0;
      s.drops = [];
      if (reduced) {
        addSamples(TOTAL);
        writeStats();
        runner.kick();
        return;
      }
      s.runStart = performance.now();
      s.running = true;
      setRunning(true);
      runner.kick();
    };

    const update = (now) => {
      const dt = Math.min(50, now - s.last) / 1000;
      s.last = now;
      if (!area) return;

      if (s.running) {
        const p = clamp((now - s.runStart) / RUN_MS, 0, 1);
        const target = Math.round(TOTAL * easeInOutCubic(p));
        addSamples(target - s.n);
        const spawn = p < 0.97 ? 3 : 0;
        for (let i = 0; i < spawn; i += 1) {
          s.drops.push({ v: sampleSeason(), y: area.top - 20 - Math.random() * 40, vy: 520 + Math.random() * 380 });
        }
        if (p >= 1) {
          s.running = false;
          setRunning(false);
        }
      }

      s.drops = s.drops.filter((drop) => {
        drop.vy += 600 * dt;
        drop.y += drop.vy * dt;
        const b = Math.min(BINS - 1, Math.floor(drop.v * BINS));
        return drop.y < area.bottom - stackHeight(b);
      });
      writeStats();
    };

    const stackHeight = (b) => {
      const peak = TOTAL * expectedPeak;
      const squares = Math.min(area.maxStack, Math.round((s.counts[b] / peak) * area.maxStack));
      return squares * area.col;
    };

    const draw = (ctx, W, H) => {
      const left = 14;
      const right = W - 14;
      const top = 44;
      const bottom = H - 34;
      const col = (right - left) / BINS;
      area = { left, right, top, bottom, col, maxStack: Math.floor((bottom - top - 10) / col) };
      const sq = Math.max(2, col * 0.74);
      const off = (col - sq) / 2;
      ctx.clearRect(0, 0, W, H);

      // Columns of seasons: payout seasons solid white, the rest grey.
      const peak = TOTAL * expectedPeak;
      for (let b = 0; b < BINS; b += 1) {
        const squares = Math.min(area.maxStack, Math.round((s.counts[b] / peak) * area.maxStack));
        const pays = (b + 0.5) / BINS < s.trigger;
        ctx.fillStyle = pays ? "#fff" : "#4a4a4a";
        for (let k = 0; k < squares; k += 1) {
          ctx.fillRect(left + b * col + off, bottom - (k + 1) * col + off, sq, sq);
        }
      }

      // Rain, kept below the chart's caption.
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 34, W, H - 34);
      ctx.clip();
      ctx.fillStyle = "#fff";
      s.drops.forEach((drop) => {
        const x = left + Math.min(BINS - 1, Math.floor(drop.v * BINS)) * col + col / 2;
        ctx.fillRect(x - 0.75, drop.y - 12, 1.5, 12);
      });
      ctx.restore();

      // Axis
      ctx.fillStyle = "#3a3a3a";
      ctx.fillRect(left, bottom + 4, right - left, 1);
      setFont(ctx, 12, 500);
      ctx.fillStyle = "#8c8c8c";
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.fillText("Drier seasons", left, bottom + 12);
      ctx.textAlign = "right";
      ctx.fillText("Wetter seasons", right, bottom + 12);

      // Trigger line
      const tx = Math.round(left + s.trigger * (right - left)) + 0.5;
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(tx, top - 4);
      ctx.lineTo(tx, bottom + 4);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#fff";
      ctx.fillRect(tx - 4.5, bottom + 1, 9, 9);
      ctx.textAlign = tx > W * 0.7 ? "right" : "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("Payout trigger", tx + (tx > W * 0.7 ? -8 : 8), top + 6);
      ctx.fillStyle = "#8c8c8c";
      ctx.textAlign = "left";
      ctx.fillText("Each square is a share of simulated seasons", left, 22);
    };

    const runner = runCanvas(canvas, {
      update,
      draw,
      isAnimating: () => s.running || s.drops.length > 0,
      onFirstVisible: () => run(),
    });

    // Drag across the chart to move the trigger.
    let dragging = false;
    const setFromPointer = (event) => {
      if (!area) return;
      const bounds = canvas.getBoundingClientRect();
      const v = clamp((event.clientX - bounds.left - area.left) / (area.right - area.left), 0.15, 0.7);
      setTrigger(Math.round(v * 100) / 100);
    };
    const onDown = (event) => {
      dragging = true;
      canvas.setPointerCapture(event.pointerId);
      setFromPointer(event);
    };
    const onMove = (event) => dragging && setFromPointer(event);
    const onUp = () => { dragging = false; };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);

    engineRef.current = {
      run,
      setTrigger(value) {
        s.trigger = value;
        writeStats();
        runner.kick();
      },
    };
    writeStats();

    return () => {
      runner.destroy();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setTrigger(trigger);
  }, [trigger]);

  return (
    <figure className={`demo${compact ? " is-compact" : ""}`}>
      <div className="demo-screen">
        <canvas
          ref={canvasRef}
          className="demo-canvas demo-canvas-drag"
          role="img"
          aria-label="Simulated rainfall seasons pile up into a histogram. Seasons drier than the payout trigger are shown in white."
        />
      </div>
      <figcaption className="demo-panel">
        <div className="demo-readouts">
          <p><span>Seasons simulated</span><strong ref={countRef}>0</strong></p>
          <p><span>Seasons that pay out</span><strong ref={chanceRef}>–</strong></p>
        </div>
        <label className="demo-range">
          <span>Payout trigger</span>
          <input
            type="range"
            min="0.15"
            max="0.7"
            step="0.01"
            value={trigger}
            onChange={(event) => setTrigger(Number(event.target.value))}
          />
        </label>
        <button type="button" className="button button-small" onClick={() => engineRef.current?.run()} disabled={running}>
          Run the simulation again
        </button>
      </figcaption>
      <p className="demo-note">
        An illustration of the pricing step, with made-up rainfall: simulate many seasons, then count how
        often the index falls below the trigger. Drag the chart or the slider to move the trigger.
      </p>
    </figure>
  );
};

export default RainfallDemo;
