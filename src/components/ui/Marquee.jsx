/**
 * A row of chips drifting sideways without end. The list is drawn enough
 * times to stay wider than its row, and the track slides by exactly one
 * copy, so the loop has no seam or gap. The copies are hidden from screen
 * readers; with reduced motion the row holds still and wraps instead.
 * `reverse` runs it the other way, `speed` is seconds per loop.
 */
const Marquee = ({ items, label, reverse = false, speed = 40, separator = null, className = "" }) => {
  const copies = Math.max(2, Math.ceil(24 / items.length));
  const row = (hidden, key) => (
    <ul key={key} className="marquee-row" aria-hidden={hidden || undefined} aria-label={hidden ? undefined : label}>
      {items.map((item, i) => (
        <li key={`${item}-${i}`} className={separator ? "marquee-step" : "chip"}>
          {item}
          {separator && <span className="marquee-sep" aria-hidden="true">{separator}</span>}
        </li>
      ))}
    </ul>
  );

  return (
    <div
      className={`marquee ${reverse ? "is-reverse" : ""} ${className}`}
      style={{ "--speed": `${speed}s`, "--copies": copies }}
    >
      <div className="marquee-track">
        {Array.from({ length: copies }, (_, k) => row(k > 0, k))}
      </div>
    </div>
  );
};

export default Marquee;
