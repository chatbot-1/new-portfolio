import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../../lib/hooks";
import { RIDE, createRide } from "../hero/ride";

/**
 * The night ride, sized to a card's picture window: the road runs along the
 * bottom of the frame. Hovering stirs the points; a click opens the throttle.
 * It runs only while it's on screen and the tab is in front.
 */
const RideArt = () => {
  const frameRef = useRef(null);
  const canvasRef = useRef(null);
  const [hinted, setHinted] = useState(false);

  useEffect(() => {
    const frame = frameRef.current;
    const canvas = canvasRef.current;
    const engine = createRide(canvas, { reduced: prefersReducedMotion() });
    if (!engine) return undefined;
    let visible = false;

    const resize = () => {
      const W = frame.clientWidth;
      const H = frame.clientHeight;
      if (!W || !H) return;
      // No name to ride along here: the road sits near the bottom edge and
      // the sky opens from the top of the frame.
      const layout = { navH: -Math.min(40, H * 0.16), keep: null, nameTop: H - Math.max(14, H * 0.07), letters: [] };
      engine.resize(W, H, Math.min(window.devicePixelRatio || 1, 2), layout);
    };

    const sync = () => {
      if (visible && !document.hidden) engine.start();
      else engine.stop();
    };

    const local = (event) => {
      const box = frame.getBoundingClientRect();
      return [event.clientX - box.left, event.clientY - box.top];
    };
    const onMove = (event) => {
      if (event.pointerType === "touch") return;
      const [x, y] = local(event);
      engine.pointer(x, y);
      canvas.style.cursor = engine.cursor(x, y);
    };
    const onLeave = () => engine.leave();
    const onClick = () => {
      engine.explode();
      setHinted(true);
    };

    resize();
    frame.addEventListener("pointermove", onMove);
    frame.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("click", onClick);

    let resizeFrame = 0;
    const resizeObserver = new ResizeObserver(() => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(resize);
    });
    resizeObserver.observe(frame);
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    visibility.observe(frame);
    document.addEventListener("visibilitychange", sync);

    return () => {
      cancelAnimationFrame(resizeFrame);
      resizeObserver.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", sync);
      frame.removeEventListener("pointermove", onMove);
      frame.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("click", onClick);
      engine.destroy();
    };
  }, []);

  return (
    <div ref={frameRef} className="ride-frame">
      <canvas ref={canvasRef} className="ride-canvas" role="img" aria-label={RIDE.aria} />
      <p className={`ride-hint ${hinted ? "is-hidden" : ""}`} aria-hidden="true">Click the bike</p>
    </div>
  );
};

export default RideArt;
