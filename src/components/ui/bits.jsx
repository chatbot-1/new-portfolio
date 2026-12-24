import { FiArrowUpRight } from "react-icons/fi";

/** The pixel "A" with a cursor beside it: the site's mark, as in the favicon. */
export const LogoMark = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true" className="logo-mark">
    <path fill="currentColor" d="M3 12V5h1V4h1V3h2v1h1v1h1v7H7V9H5v3zm2-5h2V5H5z" />
    <rect className="logo-cursor" x="10" y="10" width="3" height="2" fill="currentColor" />
  </svg>
);

/** The small lit square that follows the name, in place of a sparkle. */
export const NameMark = () => <span className="name-mark" aria-hidden="true" />;

/** The round "go" button in a card's corner. Decorative: the card is the link. */
export const Go = ({ label }) => (
  <span className="go" aria-hidden={label ? undefined : "true"}>
    <FiArrowUpRight aria-hidden="true" />
    {label && <span className="visually-hidden">{label}</span>}
  </span>
);

/** A thread hanging from a card's top edge, with a pixel on the end. */
export const Hang = ({ side = "left" }) => <span className={`hang hang-${side}`} aria-hidden="true" />;

/** A row of dashed, monospaced tags. */
export const Chips = ({ items, label, className = "" }) => (
  <ul className={`chips ${className}`} aria-label={label}>
    {items.map((item) => <li key={item} className="chip">{item}</li>)}
  </ul>
);

/** "Live", "Open source", "Research": a project's state, with a ring beside it. */
export const StatusTag = ({ status }) => (
  <span className={`status-tag status-${status.toLowerCase().replace(/\s+/g, "-")}`}>
    <span className="status-ring" aria-hidden="true" />
    {status}
  </span>
);

/** A card heading with a dimmer second half: "Let's / work together." */
export const SplitTitle = ({ lead, rest, dim, as: Tag = "h2" }) => (
  <Tag className="split-title">
    <span>{lead}</span>
    <span>
      {rest} <span className="split-dim">{dim}</span>
    </span>
  </Tag>
);
