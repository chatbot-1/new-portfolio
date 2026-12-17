import { fitCanvas } from "../../lib/canvas";

/**
 * Drives a demo canvas: keeps it sized to its box, renders only while it is
 * on screen, and stops the frame loop whenever `isAnimating()` says nothing
 * is moving. Call `kick()` after changing state to draw again.
 */
export const runCanvas = (canvas, { update, draw, isAnimating, onResize, onFirstVisible }) => {
  let frame = 0;
  let visible = false;
  let seen = false;
  let disposed = false;
  let size = fitCanvas(canvas);

  const tick = (now) => {
    frame = 0;
    if (disposed) return;
    update?.(now);
    draw(size.ctx, size.width, size.height, now);
    if (isAnimating()) kick();
  };

  function kick() {
    if (!frame && visible && !disposed) frame = requestAnimationFrame(tick);
  }

  const resizeObserver = new ResizeObserver(() => {
    size = fitCanvas(canvas);
    onResize?.(size);
    kick();
  });
  resizeObserver.observe(canvas);

  const visibilityObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !seen && entry.intersectionRatio >= 0.35) {
      seen = true;
      onFirstVisible?.();
    }
    kick();
  }, { threshold: [0, 0.35] });
  visibilityObserver.observe(canvas);

  // Canvas text needs the web font before its first real draw.
  document.fonts?.ready.then(kick);

  return {
    kick,
    destroy() {
      disposed = true;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
    },
  };
};
