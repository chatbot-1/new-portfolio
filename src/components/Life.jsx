import { useEffect, useMemo, useRef, useState } from "react";
import { FiArrowLeft, FiArrowRight, FiX } from "react-icons/fi";
import { pursuitPhotos } from "../data/media";
import { pursuits } from "../data/portfolio";
import { clamp, easeInOutCubic, smoothstep } from "../lib/canvas";
import { prefersReducedMotion } from "../lib/hooks";
import { createPrint } from "./life/prints";

/**
 * A white sun rises over a horizon as you scroll, then grows until the
 * whole screen is white: the page leaves the screen for daylight.
 */
const Sunrise = () => {
  const runwayRef = useRef(null);
  const stageRef = useRef(null);
  const clipRef = useRef(null);
  const sunRef = useRef(null);
  const horizonRef = useRef(null);

  useEffect(() => {
    const runway = runwayRef.current;
    const stage = stageRef.current;
    if (prefersReducedMotion()) {
      runway.classList.add("is-static");
      return undefined;
    }
    let frame = 0;

    const update = () => {
      frame = 0;
      const W = stage.clientWidth;
      const H = stage.clientHeight;
      const bounds = runway.getBoundingClientRect();
      const p = clamp(-bounds.top / Math.max(1, bounds.height - H), 0, 1);

      const horizon = H * 0.7;
      const r0 = Math.min(W, H) * 0.11;
      const rise = easeInOutCubic(smoothstep(0, 0.38, p));
      const grow = easeInOutCubic(smoothstep(0.36, 0.94, p));
      const cy = horizon + r0 - rise * r0 * 2.3 - grow * H * 0.08;
      const cover = Math.hypot(W / 2, Math.max(cy, H - cy)) + 4;
      const r = r0 + (cover - r0) * grow;

      clipRef.current.style.clipPath = `inset(0 0 ${(H - horizon) * (1 - smoothstep(0.3, 0.5, p))}px 0)`;
      sunRef.current.style.clipPath = `circle(${r}px at 50% ${cy}px)`;
      horizonRef.current.style.top = `${horizon}px`;
      horizonRef.current.style.opacity = String(1 - smoothstep(0.5, 0.8, p));
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <div ref={runwayRef} className="sunrise" data-nav="blend">
      <div ref={stageRef} className="sunrise-stage">
        <div ref={clipRef} className="sunrise-clip"><div ref={sunRef} className="sunrise-sun" /></div>
        <span ref={horizonRef} className="sunrise-horizon" aria-hidden="true" />
        <div className="sunrise-copy">
          <h2 className="sunrise-title">Off the clock</h2>
          <p className="sunrise-lede">
            When I close my laptop, I trade the screen for open roads, running trails, and the saddle.
          </p>
        </div>
      </div>
    </div>
  );
};

/**
 * The pursuits as one long road: the page pins and scrolling travels sideways
 * through them, each photo developing out of dots as it comes into view and
 * dissolving again as it leaves. Phones, and anyone who prefers less motion,
 * get the same chapters stacked down the page.
 */
const Journey = ({ sheets, onOpen }) => {
  const runwayRef = useRef(null);
  const stageRef = useRef(null);
  const trackRef = useRef(null);
  const barRef = useRef(null);

  useEffect(() => {
    const runway = runwayRef.current;
    const stage = stageRef.current;
    const track = trackRef.current;
    const reduced = prefersReducedMotion();
    const buttons = [...track.querySelectorAll(".print-button")];
    const prints = buttons.map(createPrint);
    const wide = window.matchMedia("(min-width: 761px)");
    let horizontal = false;
    let distance = 0;
    let frame = 0;

    const update = () => {
      frame = 0;
      const W = stage.clientWidth;
      const H = window.innerHeight;
      if (horizontal) {
        const box = runway.getBoundingClientRect();
        const p = clamp(-box.top / Math.max(1, box.height - H), 0, 1);
        track.style.transform = `translate3d(${-p * distance}px, 0, 0)`;
        barRef.current.style.transform = `scaleX(${p})`;
      }
      prints.forEach((print) => {
        if (reduced) {
          print.develop(1);
          return;
        }
        // Fully developed while (nearly) all of it is in view; dots at the edges.
        const r = print.rect();
        const [c, size, room] = horizontal ? [r.left + r.width / 2, r.width, W] : [r.top + r.height / 2, r.height, H];
        print.develop(Math.min(smoothstep(room + size * 0.3, room - size * 0.85, c), smoothstep(-size * 0.3, size * 0.85, c)));
      });
    };

    const layout = () => {
      horizontal = wide.matches && !reduced;
      runway.classList.toggle("is-horizontal", horizontal);
      if (horizontal) {
        track.style.transform = "";
        distance = Math.max(0, track.scrollWidth - stage.clientWidth);
        runway.style.height = `${stage.clientHeight + distance}px`;
      } else {
        runway.style.height = "";
        track.style.transform = "";
        distance = 0;
      }
      prints.forEach((print) => print.measure());
      update();
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    // The cursor breaks a photo back into dots where it touches.
    const handlers = buttons.map((button, i) => {
      const move = (event) => {
        if (event.pointerType === "touch" || reduced) return;
        const box = button.getBoundingClientRect();
        prints[i].touch(event.clientX - box.left, event.clientY - box.top);
      };
      const leave = () => prints[i].release();
      button.addEventListener("pointermove", move);
      button.addEventListener("pointerleave", leave);
      return () => {
        button.removeEventListener("pointermove", move);
        button.removeEventListener("pointerleave", leave);
      };
    });

    layout();
    const resizeObserver = new ResizeObserver(layout);
    resizeObserver.observe(stage);
    wide.addEventListener("change", layout);
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      wide.removeEventListener("change", layout);
      window.removeEventListener("scroll", schedule);
      handlers.forEach((off) => off());
      prints.forEach((print) => print.destroy());
    };
  }, []);

  let frameNumber = 0;

  return (
    <div ref={runwayRef} className="journey" data-nav="light">
      <div ref={stageRef} className="journey-stage">
        <div ref={trackRef} className="journey-track">
          {sheets.map((sheet) => (
            <section key={sheet.photoId} className="chapter" aria-labelledby={`chapter-${sheet.photoId}`}>
              <header className="chapter-head">
                <h3 id={`chapter-${sheet.photoId}`}>{sheet.title}</h3>
                <p>{sheet.note}</p>
              </header>
              <ul className="chapter-photos">
                {sheet.photos.map((photo, i) => {
                  frameNumber += 1;
                  const flatIndex = frameNumber - 1;
                  return (
                    <li key={i} className="print">
                      {photo ? (
                        <button
                          type="button"
                          className="print-button"
                          onClick={() => onOpen(flatIndex)}
                          aria-label={`Open ${sheet.title}, photo ${i + 1} of ${sheet.photos.length}`}
                        >
                          <img src={photo.thumb} alt="" crossOrigin="anonymous" loading="lazy" decoding="async" />
                          <canvas aria-hidden="true" />
                        </button>
                      ) : (
                        <span className="print-empty">Photo coming soon</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
        <div className="journey-progress" aria-hidden="true"><span ref={barRef} /></div>
      </div>
    </div>
  );
};

const Life = () => {
  const sheets = useMemo(
    () => pursuits.map((pursuit) => ({ ...pursuit, photos: pursuitPhotos(pursuit.photoId) })),
    [],
  );
  const frames = useMemo(
    () => sheets.flatMap((sheet) => sheet.photos.map((photo, i) => ({
      photo,
      title: sheet.title,
      index: i,
      count: sheet.photos.length,
    }))),
    [sheets],
  );

  const [viewing, setViewing] = useState(-1);
  const [loaded, setLoaded] = useState(() => new Set());
  const dialogRef = useRef(null);
  const swipe = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (viewing >= 0 && !dialog.open) dialog.showModal();
    if (viewing < 0 && dialog.open) dialog.close();
    // Warm up the neighbours so stepping through feels instant.
    if (viewing >= 0) {
      [viewing - 1, viewing + 1].forEach((i) => {
        const photo = frames[(i + frames.length) % frames.length]?.photo;
        if (photo) new Image().src = photo.full;
      });
    }
  }, [viewing, frames]);

  const markLoaded = (src) => setLoaded((previous) => new Set(previous).add(src));

  const available = (i) => Boolean(frames[i]?.photo);
  const step = (direction) => {
    setViewing((current) => {
      let next = current;
      for (let k = 0; k < frames.length; k += 1) {
        next = (next + direction + frames.length) % frames.length;
        if (available(next)) return next;
      }
      return current;
    });
  };

  const current = frames[viewing];

  return (
    <section id="life" className="life">
      <Sunrise />

      <Journey sheets={sheets} onOpen={setViewing} />

      <dialog
        ref={dialogRef}
        className="viewer"
        aria-label="Photo viewer"
        onClose={() => setViewing(-1)}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") step(1);
          if (event.key === "ArrowLeft") step(-1);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) setViewing(-1);
        }}
      >
        {current?.photo && (
          <>
            <button type="button" className="viewer-button viewer-close" onClick={() => setViewing(-1)} aria-label="Close photo viewer">
              <FiX aria-hidden="true" />
            </button>
            <figure
              className="viewer-figure"
              onPointerDown={(event) => { swipe.current = event.clientX; }}
              onPointerUp={(event) => {
                if (swipe.current === null) return;
                const delta = event.clientX - swipe.current;
                swipe.current = null;
                if (Math.abs(delta) > 50) step(delta < 0 ? 1 : -1);
              }}
            >
              {!loaded.has(current.photo.full) && <p className="viewer-loading">Loading photo</p>}
              <img
                key={current.photo.full}
                src={current.photo.full}
                alt={`${current.title}, photo ${current.index + 1} of ${current.count}`}
                className={loaded.has(current.photo.full) ? "is-loaded" : undefined}
                onLoad={() => markLoaded(current.photo.full)}
              />
              <figcaption>
                <span>{current.title}</span>
                <span>{current.index + 1} of {current.count}</span>
              </figcaption>
            </figure>
            <button type="button" className="viewer-button viewer-prev" onClick={() => step(-1)} aria-label="Previous photo">
              <FiArrowLeft aria-hidden="true" />
            </button>
            <button type="button" className="viewer-button viewer-next" onClick={() => step(1)} aria-label="Next photo">
              <FiArrowRight aria-hidden="true" />
            </button>
          </>
        )}
      </dialog>
    </section>
  );
};

export default Life;
