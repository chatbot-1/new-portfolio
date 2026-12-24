import { FiArrowUpRight } from "react-icons/fi";
import { Link } from "react-router-dom";
import { useVisitorNumber } from "../../lib/wallApi";

const format = (n) => n.toLocaleString("en");

// Dot-matrix placeholder while the number loads; it keeps the space steady.
const Placeholder = () => <span className="visitor-digits is-waiting" aria-hidden="true">····</span>;

/** "You're visitor No. 1,234" for the wall page, with dot-matrix digits. */
export const VisitorNumber = () => {
  const { number, done } = useVisitorNumber();
  if (done && !number) return null;
  return (
    <p className="visitor-line">
      You’re visitor{" "}
      {number ? <span className="visitor-digits">No. {format(number)}</span> : <Placeholder />}
    </p>
  );
};

/** The home page's way in to the wall, with this visitor's number. */
export const VisitorPill = () => {
  const { number, done } = useVisitorNumber();
  return (
    <Link className="visitor-pill" to="/wall" data-reveal data-reveal-delay="60">
      {number && <>You’re visitor <span className="visitor-digits">No. {format(number)}</span></>}
      {!done && <Placeholder />}
      {(number || !done) && <span className="visitor-sep" aria-hidden="true">·</span>}
      Sign the wall
      <FiArrowUpRight aria-hidden="true" />
    </Link>
  );
};
