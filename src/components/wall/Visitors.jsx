import { FiArrowUpRight } from "react-icons/fi";
import { Link } from "react-router-dom";
import { useVisitorCount } from "../../lib/wallApi";

const format = (n) => n.toLocaleString("en");
const visitors = (n) => (n === 1 ? "visitor" : "visitors");

// Dot-matrix placeholder while the count loads; it keeps the space steady.
const Placeholder = () => <span className="visitor-digits is-waiting" aria-hidden="true">····</span>;

/** "1,234 visitors so far" for the wall page, with dot-matrix digits. */
export const VisitorNumber = () => {
  const { count, done } = useVisitorCount();
  if (done && !count) return null;
  return (
    <p className="visitor-line">
      {count
        ? <><span className="visitor-digits">{format(count)}</span> {visitors(count)} so far</>
        : <Placeholder />}
    </p>
  );
};

/** The home page's way in to the wall, with the visitor count. */
export const VisitorPill = () => {
  const { count, done } = useVisitorCount();
  return (
    <Link className="visitor-pill" to="/wall" data-reveal data-reveal-delay="60">
      {count && <><span className="visitor-digits">{format(count)}</span> {visitors(count)} so far</>}
      {!done && <Placeholder />}
      {(count || !done) && <span className="visitor-sep" aria-hidden="true">·</span>}
      Sign the wall
      <FiArrowUpRight aria-hidden="true" />
    </Link>
  );
};
