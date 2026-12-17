import { useEffect, useRef, useState } from "react";
import { FiArrowDown, FiArrowUpRight } from "react-icons/fi";
import apparitionUrl from "../assets/apparition.bin?url";
import { profile } from "../data/portfolio";
import { clamp } from "../lib/canvas";
import { prefersReducedMotion, useFitText } from "../lib/hooks";
import { createApparition, drawApparitionStill, loadApparition } from "./hero/apparition";

/**
 * Places the figure in a W×H hero. `name` and `intro` are the measured boxes of
 * the giant name and the intro block, `copy` the words inside it, all relative
 * to the hero.
 */
const layoutFor = (W, H, name, intro, copy, data) => {
  const navH = W <= 760 ? 60 : 72;
  const sceneW = data.right - data.left;
  const sceneH = data.top - data.bottom;
  const dim = [copy.left, copy.top, copy.right, copy.bottom]; // the galaxy dims behind the words
  if (W / H > 1.05 && W > 760) {
    // Right of the intro copy; the wheels sink a little way behind the name.
    const keepX = intro.right + 8;
    const top = navH + 28;
    const floor = name.top + (name.bottom - name.top) * 0.3;
    const scale = clamp(Math.min((floor - top) / sceneH, (W - keepX - 80) / (sceneW + 0.6)), 50, 220);
    return {
      cx: Math.min(W - 40 - data.right * scale, Math.max(W * 0.64, keepX + 40 - data.left * scale)),
      cy: top + data.top * scale,
      scale,
      keepX,
      keepFade: 140,
      maxY: H + 100,
      nameTop: name.top,
      navH,
      tall: false,
      dim,
    };
  }
  // Phones and tall screens: above the name, as wide as the screen allows.
  const room = name.top > 0 ? name.top : H * 0.55;
  const scale = clamp(Math.min((W - 40) / sceneW, (room + 10 - navH - 20) / sceneH), 40, 200);
  return {
    cx: W / 2 - ((data.left + data.right) / 2) * scale,
    cy: navH + 20 + data.top * scale,
    scale,
    keepX: -1e4,
    keepFade: 1,
    maxY: name.bottom + 10,
    nameTop: name.top,
    navH,
    tall: true,
    dim,
  };
};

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
    const reduced = prefersReducedMotion();
    let disposed = false;
    let engine = null;
    let data = null;
    let visible = true;
    const cleanups = [];

    // Don't hold the name back for long if the dots are slow to arrive.
    const readyTimer = setTimeout(() => setReady(true), 1400);

    const measure = () => {
      const box = section.getBoundingClientRect();
      const rel = (el) => {
        const r = el.getBoundingClientRect();
        return { top: r.top - box.top, bottom: r.bottom - box.top, left: r.left - box.left, right: r.right - box.left };
      };
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const intro = introRef.current;
      const first = rel(intro.firstElementChild);
      const last = rel(intro.lastElementChild);
      const copy = { left: first.left, top: first.top, right: Math.max(first.right, last.right), bottom: last.bottom };
      const layout = layoutFor(box.width, box.height, rel(nameRef.current), rel(intro), copy, data);
      return { W: box.width, H: box.height, dpr, layout };
    };

    const resize = () => {
      if (!data) return;
      const { W, H, dpr, layout } = measure();
      if (engine) engine.resize(W, H, dpr, layout);
      else drawApparitionStill(canvas, data, W, H, dpr, layout);
    };

    const local = (event) => {
      const box = section.getBoundingClientRect();
      return [event.clientX - box.left, event.clientY - box.top];
    };

    const sync = () => {
      if (!engine) return;
      if (visible && !document.hidden) engine.start();
      else engine.stop();
    };

    loadApparition(apparitionUrl)
      .then((loaded) => {
        if (disposed) return;
        data = loaded;
        engine = createApparition(canvas, data, { reduced });
        resize();
        sync();
        setReady(true);
        if (!engine) return;

        const onMove = (event) => {
          if (event.pointerType === "touch") return;
          const [x, y] = local(event);
          engine.pointer(x, y);
          canvas.style.cursor = engine.hits(x, y) ? "pointer" : "";
        };
        const onLeave = () => engine.leave();
        const onClick = (event) => {
          const [x, y] = local(event);
          if (!engine.hits(x, y)) return;
          engine.scatter();
          setHinted(true);
        };
        section.addEventListener("pointermove", onMove);
        section.addEventListener("pointerleave", onLeave);
        canvas.addEventListener("click", onClick);
        cleanups.push(() => {
          section.removeEventListener("pointermove", onMove);
          section.removeEventListener("pointerleave", onLeave);
          canvas.removeEventListener("click", onClick);
        });
      })
      .catch((error) => {
        console.error(error);
        setReady(true);
      });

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
      disposed = true;
      clearTimeout(readyTimer);
      cancelAnimationFrame(resizeFrame);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      document.removeEventListener("visibilitychange", sync);
      cleanups.forEach((fn) => fn());
      engine?.destroy();
    };
  }, []);

  let charIndex = 0;
  const words = profile.name.split(" ");

  return (
    <section id="top" ref={sectionRef} className={`hero${ready ? " is-ready" : ""}`} data-nav="blend">
      <canvas
        ref={canvasRef}
        className="hero-canvas"
        role="img"
        aria-label={`A phantom of ${profile.name} with a motorcycle, made of drifting white dots, in front of a black hole at the heart of a spiral galaxy. The rider turns to watch the cursor.`}
      />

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
        Hover to wake it. Click to scatter it.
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
