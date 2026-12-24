import { useEffect, useRef } from "react";
import { FiArrowRight } from "react-icons/fi";
import { Link, useNavigate } from "react-router-dom";
import { clamp } from "../../lib/canvas";

const FINISH_AT = 0.96; // reaching the end opens the page without letting go
const RELEASE_AT = 0.6; // letting go past here finishes the slide too

/**
 * "Slide to contact": drag the knob (or anywhere on the track) toward the
 * end to open the contact page. A plain click or Enter on the track works
 * just as well. The track is a link, so a mouse drag would normally pick up
 * the link itself and cancel the slide: native link dragging is switched off.
 *
 * The drag listens on the window as well as the track, so a release that
 * lands somewhere else (outside the window, after the browser drops the
 * pointer capture, or while the tab loses focus) still ends the slide
 * instead of leaving the knob stuck halfway.
 */
const SlideToContact = ({ to = "/contact", label = "slide to contact." }) => {
  const navigate = useNavigate();
  const trackRef = useRef(null);
  const knobRef = useRef(null);
  const drag = useRef(null);
  const unbind = useRef(() => {});

  useEffect(() => () => unbind.current(), []);

  const setOffset = (x, max, animate) => {
    const knob = knobRef.current;
    const track = trackRef.current;
    if (!knob || !track) return;
    knob.style.transition = animate ? "transform 0.3s cubic-bezier(0.2, 0.7, 0, 1)" : "none";
    knob.style.transform = `translateX(${x}px)`;
    track.style.setProperty("--slide", String(max ? x / max : 0));
  };

  const finish = () => {
    const d = drag.current;
    if (!d || d.done) return;
    d.done = true;
    setOffset(d.max, d.max, true);
    setTimeout(() => navigate(to), 160);
  };

  // Ends the drag once, whichever event gets here first.
  const release = () => {
    unbind.current();
    const d = drag.current;
    if (!d || d.released) return;
    d.released = true;
    if (!d.done) {
      if (d.moved && d.x >= d.max * RELEASE_AT) finish();
      else setOffset(0, d.max, true);
    }
    // The click that follows a drag must not open the page a second time.
    if (!d.done) setTimeout(() => { if (drag.current === d) drag.current = null; }, 0);
  };

  const move = (event) => {
    const d = drag.current;
    if (!d || d.done || d.released || event.pointerId !== d.id) return;
    // The mouse button is already up: the release went missing.
    if (event.pointerType === "mouse" && event.buttons === 0) {
      release();
      return;
    }
    d.x = clamp(event.clientX - d.start, 0, d.max);
    if (Math.abs(event.clientX - d.start) > 4) d.moved = true;
    setOffset(d.x, d.max, false);
    if (d.x >= d.max * FINISH_AT) finish();
  };

  const onPointerDown = (event) => {
    if (event.button !== 0 || drag.current?.done) return;
    // Keep the press from selecting the label text while dragging.
    event.preventDefault();
    unbind.current();
    const track = trackRef.current;
    const pad = parseFloat(getComputedStyle(track).paddingLeft) || 0;
    const max = track.clientWidth - knobRef.current.offsetWidth - pad * 2;
    const d = { id: event.pointerId, start: event.clientX, x: 0, max, moved: false, done: false, released: false };
    drag.current = d;
    try {
      track.setPointerCapture(event.pointerId);
    } catch {
      // The window listeners below still follow the drag.
    }

    const onUp = (e) => { if (e.pointerId === d.id) release(); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("blur", release);
    unbind.current = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("blur", release);
      unbind.current = () => {};
    };
  };

  return (
    <Link
      ref={trackRef}
      to={to}
      className="slide"
      draggable={false}
      onDragStart={(event) => event.preventDefault()}
      onPointerDown={onPointerDown}
      onLostPointerCapture={release}
      onClick={(event) => {
        if (drag.current?.moved || drag.current?.done) event.preventDefault();
      }}
    >
      <span ref={knobRef} className="slide-knob" aria-hidden="true">
        <FiArrowRight />
      </span>
      <span className="slide-label">{label}</span>
    </Link>
  );
};

export default SlideToContact;
