import { useEffect, useRef, useState } from "react";
import { FiArrowDown, FiArrowUpRight } from "react-icons/fi";
import { profile } from "../data/portfolio";
import { prefersReducedMotion, useFitText } from "../lib/hooks";
import { RIDE, createRide } from "./hero/ride";

const Hero = () => {
  const sectionRef = useRef(null);
  const canvasRef = useRef(null);
  const nameRef = useRef(null);
  const introRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [hinted, setHinted] = useState(false);

  useFitText(nameRef);

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    const engine = createRide(canvas, { reduced: prefersReducedMotion() });
    let visible = true;

    /**
     * What the ride is placed by, relative to the hero: the nav's height,
     * the intro's text (without the padding around it), which the bike keeps
     * clear of, and the name's letters where they come to rest, ignoring the
     * rise they animate in with, and its font: the road runs along the top
     * of the letters.
     */
    const measure = () => {
      const box = section.getBoundingClientRect();
      const rel = (el) => {
        const r = el.getBoundingClientRect();
        return { top: r.top - box.top, bottom: r.bottom - box.top, left: r.left - box.left, right: r.right - box.left };
      };
      const parts = [...introRef.current.children].map(rel);
      const name = nameRef.current;
      const wrap = name.parentElement;
      const nameStyle = getComputedStyle(name);
      const layout = {
        navH: box.width <= 760 ? 60 : 72,
        keep: [
          Math.min(...parts.map((r) => r.left)),
          Math.min(...parts.map((r) => r.top)),
          Math.max(...parts.map((r) => r.right)),
          Math.max(...parts.map((r) => r.bottom)),
        ],
        nameTop: rel(name).top,
        nameFont: { family: nameStyle.fontFamily, weight: nameStyle.fontWeight, size: parseFloat(nameStyle.fontSize) },
        letters: [...name.querySelectorAll(".hero-char")].map((el) => ({
          char: el.textContent,
          left: wrap.offsetLeft + el.offsetLeft,
          top: wrap.offsetTop + el.offsetTop,
          width: el.offsetWidth,
          height: el.offsetHeight,
        })),
      };
      return { W: box.width, H: box.height, dpr: Math.min(window.devicePixelRatio || 1, 2), layout };
    };

    const resize = () => {
      const { W, H, dpr, layout } = measure();
      engine?.resize(W, H, dpr, layout);
    };

    // Runs only while the hero is on screen and the tab is in front.
    const sync = () => {
      if (!engine) return;
      if (visible && !document.hidden) engine.start();
      else engine.stop();
    };

    const local = (event) => {
      const box = section.getBoundingClientRect();
      return [event.clientX - box.left, event.clientY - box.top];
    };
    // A finger has no hover, so on touch only a tap does anything.
    const onMove = (event) => {
      if (!engine || event.pointerType === "touch") return;
      const [x, y] = local(event);
      engine.pointer(x, y);
      canvas.style.cursor = engine.cursor(x, y);
    };
    const onLeave = () => engine?.leave();
    const onClick = () => {
      if (!engine) return;
      engine.explode();
      setHinted(true);
    };

    resize();
    sync();
    setReady(true);
    section.addEventListener("pointermove", onMove);
    section.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("click", onClick);

    let resizeFrame = 0;
    const resizeObserver = new ResizeObserver(() => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(resize);
    });
    resizeObserver.observe(section);
    resizeObserver.observe(nameRef.current);

    const visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    visibilityObserver.observe(section);
    document.addEventListener("visibilitychange", sync);

    return () => {
      cancelAnimationFrame(resizeFrame);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      document.removeEventListener("visibilitychange", sync);
      section.removeEventListener("pointermove", onMove);
      section.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("click", onClick);
      engine?.destroy();
    };
  }, []);

  let charIndex = 0;
  const words = profile.name.split(" ");

  return (
    <section id="top" ref={sectionRef} className={`hero${ready ? " is-ready" : ""}`} data-nav="blend">
      <canvas ref={canvasRef} className="hero-canvas" role="img" aria-label={RIDE.aria} />

      <div ref={introRef} className="hero-intro">
        <p className="hero-lede">{profile.intro}</p>
        <p className="status"><span className="status-mark" aria-hidden="true" />{profile.availability}</p>
        <div className="hero-actions">
          <a className="button" href="#work">See my work <FiArrowDown aria-hidden="true" /></a>
          <a className="text-link" href={profile.resumeUrl} target="_blank" rel="noreferrer">
            Résumé <FiArrowUpRight aria-hidden="true" />
          </a>
        </div>
      </div>

      <p className={`hero-hint ${hinted ? "is-hidden" : ""}`} aria-hidden="true">
        {RIDE.hint}
      </p>

      <div className="hero-name-wrap">
        <h1 ref={nameRef} className="hero-name" aria-label={profile.name}>
          {words.map((word) => (
            <span key={word} className="hero-name-line" aria-hidden="true">
              {[...word].map((char) => {
                const i = charIndex;
                charIndex += 1;
                return <span key={`${char}-${i}`} className="hero-char" style={{ "--i": i }}>{char}</span>;
              })}
            </span>
          ))}
        </h1>
      </div>
    </section>
  );
};

export default Hero;
