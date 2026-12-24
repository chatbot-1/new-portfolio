import { useEffect, useMemo, useRef, useState } from "react";
import { FiArrowLeft, FiArrowRight, FiX } from "react-icons/fi";
import { useSearchParams } from "react-router-dom";
import { pursuitPhotos } from "../data/media";
import { pursuits } from "../data/portfolio";
import { usePageTitle, useReveal } from "../lib/hooks";

/**
 * Bike rides, Defence SSBs, running and horse riding: one tab each, four
 * photos a tab, and a full-screen viewer that steps through the tab's photos.
 */
const OffTheClock = () => {
  usePageTitle("Off the clock");
  const [params, setParams] = useSearchParams();
  const active = pursuits.find((pursuit) => pursuit.photoId === params.get("tab")) || pursuits[0];
  const photos = useMemo(() => pursuitPhotos(active.photoId), [active.photoId]);
  useReveal([active.photoId]);

  const [viewing, setViewing] = useState(-1);
  const [loaded, setLoaded] = useState(() => new Set());
  // Photos whose Public ID isn't in Cloudinary yet: shown as placeholders.
  const [missing, setMissing] = useState(() => new Set());
  const usable = (photo) => Boolean(photo) && !missing.has(photo.thumb);
  const dialogRef = useRef(null);
  const swipe = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (viewing >= 0 && !dialog.open) dialog.showModal();
    if (viewing < 0 && dialog.open) dialog.close();
    // Warm up the neighbours so stepping through feels instant.
    if (viewing >= 0) {
      [viewing - 1, viewing + 1].forEach((i) => {
        const photo = photos[(i + photos.length) % photos.length];
        if (photo) new Image().src = photo.full;
      });
    }
  }, [viewing, photos]);

  const step = (direction) => {
    setViewing((current) => {
      let next = current;
      for (let k = 0; k < photos.length; k += 1) {
        next = (next + direction + photos.length) % photos.length;
        if (usable(photos[next])) return next;
      }
      return current;
    });
  };

  const current = viewing >= 0 ? photos[viewing] : null;

  return (
    <div className="container page clock">
      <header className="page-head" data-reveal>
        <h1 className="page-title page-title-caps">Off the clock</h1>
        <p className="page-lede">When I close my laptop, I trade the screen for open roads, running trails, and the saddle.</p>
        <div className="tabs" role="group" aria-label="Pick a pursuit">
          {pursuits.map((pursuit) => (
            <button
              key={pursuit.photoId}
              type="button"
              className={`tab ${active.photoId === pursuit.photoId ? "is-active" : ""}`}
              aria-pressed={active.photoId === pursuit.photoId}
              onClick={() => setParams(pursuit === pursuits[0] ? {} : { tab: pursuit.photoId }, { replace: true })}
            >
              {pursuit.title}
            </button>
          ))}
        </div>
      </header>

      <p className="clock-note" key={active.photoId} data-reveal>“{active.note}”</p>

      <ul className="photo-grid" key={`grid-${active.photoId}`}>
        {photos.map((photo, i) => (
          <li key={i} className="photo-card" data-reveal data-reveal-delay={i * 70}>
            {usable(photo) ? (
              <button
                type="button"
                className="photo-frame"
                onClick={() => setViewing(i)}
                aria-label={`Open ${active.title}, photo ${i + 1} of ${photos.length}`}
              >
                <img
                  src={photo.thumb}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  onError={() => setMissing((previous) => new Set(previous).add(photo.thumb))}
                />
              </button>
            ) : (
              <span className="photo-frame photo-empty">Photo coming soon</span>
            )}
            <p className="photo-title">{active.title}</p>
            <p className="photo-meta">Photo {i + 1} of {photos.length}</p>
          </li>
        ))}
      </ul>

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
        {current && (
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
              {!loaded.has(current.full) && <p className="viewer-loading">Loading photo</p>}
              <img
                key={current.full}
                src={current.full}
                alt={`${active.title}, photo ${viewing + 1} of ${photos.length}`}
                className={loaded.has(current.full) ? "is-loaded" : undefined}
                onLoad={() => setLoaded((previous) => new Set(previous).add(current.full))}
              />
              <figcaption>
                <span>{active.title}</span>
                <span>{viewing + 1} of {photos.length}</span>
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
    </div>
  );
};

export default OffTheClock;
