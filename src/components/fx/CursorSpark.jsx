import { useEffect, useRef } from "react";
import { clamp } from "../../lib/canvas";
import { prefersReducedMotion } from "../../lib/hooks";

const INTERACTIVE = "a, button, [role='button'], input, textarea, select, label, summary, canvas[tabindex]";

/**
 * A small four-point spark that sits on the tip of the mouse pointer,
 * easing after it, tilting as it swings and swelling over anything
 * clickable. Mouse only: touch and reduced motion get none.
 */
const CursorSpark = () => {
  const ref = useRef(null);

  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (!fine.matches || prefersReducedMotion()) return undefined;
    const el = ref.current;
    const s = { x: 0, y: 0, tx: 0, ty: 0, scale: 1, target: 1, tilt: 0, on: false, frame: 0 };

    const tick = () => {
      s.frame = 0;
      const dx = s.tx - s.x;
      const dy = s.ty - s.y;
      s.x += dx * 0.3;
      s.y += dy * 0.3;
      s.scale += (s.target - s.scale) * 0.2;
      s.tilt += (clamp(dx * 1.5, -35, 35) - s.tilt) * 0.15;
      el.style.transform = `translate3d(${s.x}px, ${s.y}px, 0) rotate(${s.tilt}deg) scale(${s.scale})`;
      const moving = Math.abs(dx) + Math.abs(dy) > 0.15 || Math.abs(s.target - s.scale) > 0.01 || Math.abs(s.tilt) > 0.2;
      if (moving) s.frame = requestAnimationFrame(tick);
    };
    const kick = () => { if (!s.frame) s.frame = requestAnimationFrame(tick); };

    const move = (event) => {
      if (event.pointerType && event.pointerType !== "mouse") return;
      s.tx = event.clientX;
      s.ty = event.clientY;
      if (!s.on) {
        s.x = s.tx;
        s.y = s.ty;
        s.on = true;
        el.classList.add("is-on");
      }
      s.target = event.target.closest?.(INTERACTIVE) ? 1.55 : 1;
      kick();
    };
    const hide = () => {
      s.on = false;
      el.classList.remove("is-on");
    };
    const press = () => { s.target *= 0.7; kick(); };
    const release = (event) => { s.target = event.target.closest?.(INTERACTIVE) ? 1.55 : 1; kick(); };

    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerdown", press, { passive: true });
    document.addEventListener("pointerup", release, { passive: true });
    document.documentElement.addEventListener("pointerleave", hide);
    window.addEventListener("blur", hide);
    return () => {
      cancelAnimationFrame(s.frame);
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerdown", press);
      document.removeEventListener("pointerup", release);
      document.documentElement.removeEventListener("pointerleave", hide);
      window.removeEventListener("blur", hide);
    };
  }, []);

  return (
    <div ref={ref} className="cursor-spark" aria-hidden="true">
      <svg viewBox="0 0 24 24">
        <path d="M12 0C12.9 7.6 16.4 11.1 24 12C16.4 12.9 12.9 16.4 12 24C11.1 16.4 7.6 12.9 0 12C7.6 11.1 11.1 7.6 12 0Z" />
      </svg>
    </div>
  );
};

export default CursorSpark;
