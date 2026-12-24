import { useEffect, useRef } from "react";
import { GRID } from "../../../shared/wall";
import { clamp } from "../../lib/canvas";
import { prefersReducedMotion } from "../../lib/hooks";
import { runCanvas } from "../demos/runCanvas";
import { paintBoard } from "./paintBoard";

const SWEEP_MS = 1300;

// Lights come on along a diagonal sweep from the top left, a little uneven.
const delays = Float32Array.from({ length: GRID * GRID }, (_, i) => {
  const c = i % GRID;
  const r = Math.floor(i / GRID);
  return ((c + r) / (2 * (GRID - 1))) * 0.72 + ((c * 7 + r * 13) % 10) * 0.004;
});

/**
 * One mark on the wall. It powers up the first time it scrolls into view,
 * and again whenever the pointer comes onto its card ([data-board]).
 */
const DotBoard = ({ dots, label, className = "" }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const reduced = prefersReducedMotion();
    const s = { start: reduced ? -Infinity : null, now: 0 };
    const progress = () => (s.start === null ? 0 : clamp((s.now - s.start) / SWEEP_MS, 0, 1));
    const level = (i) => clamp((progress() - delays[i]) / 0.16, 0, 1);

    const runner = runCanvas(canvas, {
      update: (now) => { s.now = now; },
      draw: (ctx, W) => paintBoard(ctx, W, dots, progress() >= 1 ? null : level),
      isAnimating: () => s.start !== null && progress() < 1,
      onFirstVisible: () => {
        if (reduced) return;
        s.start = performance.now();
        s.now = s.start;
        runner.kick();
      },
    });

    const card = canvas.closest("[data-board]");
    const replay = () => {
      if (reduced || progress() < 1) return;
      s.start = performance.now();
      s.now = s.start;
      runner.kick();
    };
    card?.addEventListener("pointerenter", replay);
    return () => {
      runner.destroy();
      card?.removeEventListener("pointerenter", replay);
    };
  }, [dots]);

  return <canvas ref={canvasRef} className={`dot-board ${className}`} role="img" aria-label={label} />;
};

export default DotBoard;
