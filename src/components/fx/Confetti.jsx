import { useEffect, useRef, useState } from "react";
import { fitCanvas } from "../../lib/canvas";
import { prefersReducedMotion } from "../../lib/hooks";

const GREYS = ["#ffffff", "#f0f0f0", "#d6d6d6", "#b4b4b4", "#8a8a8a", "#666666"];
const LIFE_MS = 4600;
const FADE_MS = 1200;
const rand = (min, max) => min + Math.random() * (max - min);

/*
 * Pixel confetti: a light sprinkle of little squares, chips and dots, fired
 * in two small waves from both sides of the screen each time the site loads.
 * The pieces pop up near the edges, then flutter down slowly.
 */
const makePiece = (W, H, fromLeft, wave) => {
  // Mostly upward with a short lean toward the middle, so the pieces stay
  // near their own side of the screen instead of flying across it.
  const lift = rand(0.55, 1.35);
  const angle = -lift;
  const reach = Math.min(1, Math.max(0.65, W / 1440));
  const speed = rand(7, 14) * reach;
  const kind = Math.random();
  return {
    x: fromLeft ? rand(-12, 4) : W + rand(-4, 12),
    y: H * rand(0.5, 0.9),
    vx: Math.cos(angle) * speed * (fromLeft ? 1 : -1),
    vy: Math.sin(angle) * speed,
    w: kind < 0.5 ? rand(4, 7) : kind < 0.82 ? rand(2.5, 3.5) : rand(3, 5),
    h: kind < 0.5 ? 0 : kind < 0.82 ? rand(8, 12) : 0,
    round: kind >= 0.82,
    color: GREYS[Math.floor(Math.random() * GREYS.length)],
    spin: rand(0, Math.PI * 2),
    spinV: rand(-0.16, 0.16),
    flip: rand(0, Math.PI * 2),
    flipV: rand(0.06, 0.18),
    sway: rand(0, Math.PI * 2),
    swayV: rand(0.03, 0.07),
    swayA: rand(0.3, 0.9),
    fall: rand(1.8, 3.6), // the speed it settles to once it's drifting down
    delay: wave ? rand(240, 420) : rand(0, 120),
  };
};

const Confetti = () => {
  const ref = useRef(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setDone(true);
      return undefined;
    }

    const canvas = ref.current;
    // Already played (a hot reload keeps the finished state): nothing to draw.
    if (!canvas) return undefined;
    let frame = 0;
    let start = 0;
    let last = 0;
    let pieces = [];

    const run = (now) => {
      if (!start) {
        start = now;
        last = now;
        const { width: W, height: H } = fitCanvas(canvas);
        const perSide = W < 640 ? 18 : 36;
        pieces = [true, false].flatMap((fromLeft) => Array.from(
          { length: perSide },
          (_, k) => makePiece(W, H, fromLeft, k >= perSide * 0.7),
        ));
      }
      const { ctx, width: W, height: H } = fitCanvas(canvas);
      const t = now - start;
      const step = Math.min(2.5, (now - last) / 16.67);
      last = now;
      ctx.clearRect(0, 0, W, H);
      const fade = t > LIFE_MS - FADE_MS ? Math.max(0, (LIFE_MS - t) / FADE_MS) : 1;
      let live = 0;
      pieces.forEach((p) => {
        if (t < p.delay) {
          live += 1;
          return;
        }
        p.vx *= 0.972 ** step;
        p.vy = Math.min(p.vy * 0.98 ** step + 0.3 * step, p.fall);
        p.sway += p.swayV * step;
        p.x += (p.vx + Math.sin(p.sway) * p.swayA) * step;
        p.y += p.vy * step;
        p.spin += p.spinV * step;
        p.flip += p.flipV * step;
        if (p.y > H + 20 || p.x < -40 || p.x > W + 40) return;
        live += 1;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.spin);
        ctx.scale(1, Math.cos(p.flip));
        if (p.round) {
          ctx.beginPath();
          ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const h = p.h || p.w;
          ctx.fillRect(-p.w / 2, -h / 2, p.w, h);
        }
        ctx.restore();
      });
      if (t < LIFE_MS && live) frame = requestAnimationFrame(run);
      else setDone(true);
    };

    // Let the first paint land before the burst.
    const id = setTimeout(() => { frame = requestAnimationFrame(run); }, 400);
    return () => {
      clearTimeout(id);
      cancelAnimationFrame(frame);
    };
  }, []);

  if (done) return null;
  return <canvas ref={ref} className="confetti" aria-hidden="true" />;
};

export default Confetti;
