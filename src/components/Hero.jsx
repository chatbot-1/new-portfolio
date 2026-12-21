import { useEffect, useRef, useState } from "react";
import { FiArrowDown, FiArrowUpRight } from "react-icons/fi";
import { profile } from "../data/portfolio";
import { clamp } from "../lib/canvas";
import { prefersReducedMotion, useFitText } from "../lib/hooks";
import { ARTIFACTS, createArtifact } from "./hero/artifact";
import { createGalaxy, drawGalaxyStill } from "./hero/galaxy";

// What hangs in the hero. `?hero=shattered` (or cube, galaxy) picks one.
const HERO_KINDS = ["cube", "shattered", "galaxy"];
const KIND_LABELS = { cube: ARTIFACTS.cube.label, shattered: ARTIFACTS.shattered.label, galaxy: "Galaxy" };
const GALAXY_HINT = "Hover to steal its light. Click to blow it apart.";
const GALAXY_ARIA =
  "A dark sphere wrapped in a galaxy of orbiting light, drawn in white dust: hundreds of fine trails circling it on a tilted disk, a bright ring hugging it, and old stars scattered across the page.";
const heroKind = () => {
  const kind = new URLSearchParams(window.location.search).get("hero");
  return HERO_KINDS.includes(kind) ? kind : "cube";
};

/**
 * Places the galaxy in a W×H hero. `name` and `intro` are the measured
 * boxes of the giant name and the intro block, relative to the hero, and
 * `copy` is the box of the intro's text itself, which the dust dims around.
 * `G` is the radius of the galaxy's disk and `R` its unit, the radius of the
 * dark sphere at its heart; the old stars run across the whole page.
 */
const layoutFor = (W, H, name, intro, copy) => {
  const keep = [copy.left, copy.top, copy.right, copy.bottom];
  const navH = W <= 760 ? 60 : 72;
  if (W / H > 1.05 && W > 760) {
    // Right of the intro copy, centred in the room above the name.
    const left = intro.right + 24;
    const right = W - Math.min(64, Math.max(20, W * 0.04));
    const top = navH + 24;
    const floor = name.top + (name.bottom - name.top) * 0.25;
    // Tilted and turned on the diagonal, the disk spans about 0.85 of its
    // radius either side across and 0.63 up and down.
    const G = clamp(Math.min((right - left) / 2 / 0.85, (floor - top) / 2 / 0.63), 200, 700);
    return {
      cx: (left + right) / 2,
      cy: top + (floor - top) / 2,
      G,
      R: G / 5.5,
      keep,
      nameTop: name.top,
      navH,
    };
  }
  // Phones and tall screens: the sphere in the room above the name, and the
  // disk as wide as the screen allows, its ends running off the edges and
  // behind the nav and the name, as on wide screens.
  const room = name.top > 0 ? name.top : H * 0.55;
  const G = clamp(Math.min(W * 0.68, (room - navH) * 2.2), 140, 420);
  const R = G / 5.5;
  return {
    cx: W / 2,
    // A little below the middle of that room, toward the middle of the screen.
    cy: navH + (room - navH) / 2 + R * 0.6,
    G,
    R,
    keep,
    nameTop: name.top,
    navH,
  };
};

const Hero = () => {
  const sectionRef = useRef(null);
  const canvasRef = useRef(null);
  const nameRef = useRef(null);
  const introRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [hinted, setHinted] = useState(false);
  const [kind] = useState(heroKind);

  useFitText(nameRef);

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    const reduced = prefersReducedMotion();
    const engine = kind === "galaxy" ? createGalaxy(canvas, { reduced }) : createArtifact(canvas, { kind, reduced });
    let visible = true;

    const measure = () => {
      const box = section.getBoundingClientRect();
      const rel = (el) => {
        const r = el.getBoundingClientRect();
        return { top: r.top - box.top, bottom: r.bottom - box.top, left: r.left - box.left, right: r.right - box.left };
      };
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      // The intro's text, without the padding around it.
      const parts = [...introRef.current.children].map(rel);
      const copy = {
        left: Math.min(...parts.map((r) => r.left)),
        top: Math.min(...parts.map((r) => r.top)),
        right: Math.max(...parts.map((r) => r.right)),
        bottom: Math.max(...parts.map((r) => r.bottom)),
      };
      const layout = layoutFor(box.width, box.height, rel(nameRef.current), rel(introRef.current), copy);
      return { W: box.width, H: box.height, dpr, layout };
    };

    const resize = () => {
      const { W, H, dpr, layout } = measure();
      if (engine) engine.resize(W, H, dpr, layout);
      else drawGalaxyStill(canvas, W, H, dpr, layout);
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

    // An artifact can be grabbed and spun; a drag that moved isn't a click.
    let grabbed = false;
    let dragged = false;
    let downAt = [0, 0];

    const onDown = (event) => {
      if (!engine?.grab || event.button > 0) return;
      const [x, y] = local(event);
      if (!engine.grab(x, y)) return;
      grabbed = true;
      dragged = false;
      downAt = [x, y];
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = "grabbing";
    };
    const onUp = (event) => {
      if (!grabbed) return;
      grabbed = false;
      engine.release();
      if (event.pointerType === "touch") engine.leave();
      canvas.style.cursor = "";
      if (dragged) setHinted(true);
    };
    const onMove = (event) => {
      if (!engine || (event.pointerType === "touch" && !grabbed)) return;
      const [x, y] = local(event);
      engine.pointer(x, y);
      if (grabbed) {
        if (Math.hypot(x - downAt[0], y - downAt[1]) > 6) dragged = true;
        return;
      }
      // Over the galaxy the rogue star stands in for the cursor.
      canvas.style.cursor = engine.hits(x, y) ? (kind === "galaxy" ? "none" : "grab") : "";
    };
    const onLeave = () => {
      if (!grabbed) engine?.leave();
    };
    const onClick = () => {
      if (!engine) return;
      if (dragged) {
        dragged = false;
        return;
      }
      engine.explode();
      setHinted(true);
    };

    resize();
    sync();
    setReady(true);
    section.addEventListener("pointermove", onMove);
    section.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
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
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("click", onClick);
      engine?.destroy();
    };
  }, [kind]);

  let charIndex = 0;
  const words = profile.name.split(" ");

  return (
    <section id="top" ref={sectionRef} className={`hero${ready ? " is-ready" : ""}`} data-nav="blend">
      <canvas
        ref={canvasRef}
        className="hero-canvas"
        role="img"
        aria-label={kind === "galaxy" ? GALAXY_ARIA : ARTIFACTS[kind].aria}
      />

      {import.meta.env.DEV && (
        <nav className="hero-switch" aria-label="Hero object (shown in development only)">
          {HERO_KINDS.map((option) => (
            <a key={option} href={`?hero=${option}`} aria-current={option === kind ? "true" : undefined}>
              {KIND_LABELS[option]}
            </a>
          ))}
        </nav>
      )}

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
        {kind === "galaxy" ? GALAXY_HINT : ARTIFACTS[kind].hint}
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
