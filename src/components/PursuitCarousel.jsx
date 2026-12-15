import { useRef, useState } from "react";
import { FiArrowLeft, FiArrowRight, FiMove } from "react-icons/fi";

const PursuitCarousel = ({ pursuit, interactive = true }) => {
  const [active, setActive] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [unavailablePhotos, setUnavailablePhotos] = useState(() => new Set());
  const pointer = useRef(null);
  const count = pursuit.images.length;

  const imageSource = (image) => (typeof image === "string" ? image : image?.src);
  const thumbnailSource = (image) => (typeof image === "string" ? image : image?.thumbnail ?? image?.src);

  const moveTo = (index) => {
    setActive(Math.max(0, Math.min(count - 1, index)));
    setDragOffset(0);
  };

  const onPointerDown = (event) => {
    if (event.target.closest("button")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    pointer.current = { id: event.pointerId, startX: event.clientX, width: event.currentTarget.clientWidth };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  };

  const onPointerMove = (event) => {
    if (!pointer.current || pointer.current.id !== event.pointerId) return;
    setDragOffset(event.clientX - pointer.current.startX);
  };

  const onPointerUp = (event) => {
    if (!pointer.current || pointer.current.id !== event.pointerId) return;
    const delta = event.clientX - pointer.current.startX;
    if (Math.abs(delta) > Math.max(44, pointer.current.width * 0.12)) {
      moveTo(active + (delta < 0 ? 1 : -1));
    }
    pointer.current = null;
    setDragOffset(0);
    setDragging(false);
  };

  const onPointerCancel = () => {
    pointer.current = null;
    setDragOffset(0);
    setDragging(false);
  };

  return (
    <div className={`pursuit-carousel pursuit-carousel-${pursuit.tone}`}>
      <div
        className={`pursuit-window ${dragging ? "is-dragging" : ""}`}
        role="group"
        aria-roledescription="carousel"
        aria-label={`${pursuit.title} photo carousel`}
        tabIndex={interactive ? 0 : -1}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") { event.preventDefault(); moveTo(active + 1); }
          if (event.key === "ArrowLeft") { event.preventDefault(); moveTo(active - 1); }
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        <div
          className="pursuit-track"
          style={{
            "--slide-count": count,
            transform: `translate3d(calc(-${active * 100 / count}% + ${dragOffset}px), 0, 0)`,
          }}
        >
          {pursuit.images.map((image, index) => (
            <div className="pursuit-slide" key={`${pursuit.title}-${index}`} aria-hidden={active !== index}>
              {imageSource(image) && !unavailablePhotos.has(index) ? (
                <img
                  className="pursuit-photo"
                  src={imageSource(image)}
                  alt={`${pursuit.title}, photo ${index + 1}`}
                  loading={active === index ? "eager" : "lazy"}
                  decoding="async"
                  sizes="(max-width: 680px) 92vw, (max-width: 1200px) 55vw, 720px"
                  draggable="false"
                  onError={() => setUnavailablePhotos((previous) => new Set(previous).add(index))}
                />
              ) : (
                <div className={`pursuit-photo pursuit-photo-placeholder pursuit-placeholder-${index}`}>
                  <span className="pursuit-frame-mark">{pursuit.mark}</span>
                  <span className="pursuit-frame-orbit" />
                  <span className="pursuit-placeholder-caption"><i>PHOTO SLOT / {String(index + 1).padStart(2, "0")}</i><strong>YOUR MOMENT<br />GOES HERE</strong><small>IMAGE COMING SOON</small></span>
                  <span className="pursuit-frame-serial">AS / FIELD NOTES</span>
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="pursuit-window-top"><span>PERSONAL ARCHIVE</span><span>{String(active + 1).padStart(2, "0")} <i>/</i> {String(count).padStart(2, "0")}</span></div>
        <button className="pursuit-arrow pursuit-arrow-prev" type="button" tabIndex={interactive ? undefined : -1} onClick={() => moveTo(active - 1)} disabled={active === 0} aria-label={`Previous ${pursuit.title} photo`}><FiArrowLeft /></button>
        <button className="pursuit-arrow pursuit-arrow-next" type="button" tabIndex={interactive ? undefined : -1} onClick={() => moveTo(active + 1)} disabled={active === count - 1} aria-label={`Next ${pursuit.title} photo`}><FiArrowRight /></button>
        <div className="pursuit-window-bottom"><span className="pursuit-gesture"><FiMove /> SWIPE / DRAG TO SEE MORE</span><span className="pursuit-frame-hint">{count} FRAMES IN THIS SET</span></div>
      </div>

      <div className="pursuit-controls">
        <div className="pursuit-controls-heading"><span>BROWSE THE PHOTOS</span><span>SELECT A FRAME TO VIEW</span></div>
        <div className="pursuit-thumbnails" role="group" aria-label="Choose a photo">
          {pursuit.images.map((image, index) => (
            <button key={`${pursuit.title}-thumb-${index}`} type="button" tabIndex={interactive ? undefined : -1} className={active === index ? "is-active" : ""} onClick={() => moveTo(index)} aria-label={`Show ${pursuit.title} photo ${index + 1}`} aria-pressed={active === index}>
              <span className={`pursuit-thumbnail-art pursuit-thumbnail-${index}`} style={thumbnailSource(image) && !unavailablePhotos.has(index) ? { backgroundImage: `url(${thumbnailSource(image)})` } : undefined} />
              <span>{String(index + 1).padStart(2, "0")}</span>
            </button>
          ))}
        </div>
        <div className="pursuit-progress" aria-hidden="true"><i style={{ width: `${((active + 1) / count) * 100}%` }} /></div>
      </div>
    </div>
  );
};

export default PursuitCarousel;
