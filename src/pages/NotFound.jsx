import { Link } from "react-router-dom";
import { Go, Hang, SplitTitle } from "../components/ui/bits";
import { usePageTitle } from "../lib/hooks";

const NotFound = () => {
  usePageTitle("Page not found");
  return (
    <div className="container page not-found">
      <section className="card cta-card not-found-card">
        <Link className="card-link" to="/" aria-label="Go to the home page" />
        <Hang />
        <p className="eyebrow">404</p>
        <div className="card-foot">
          <SplitTitle as="h1" lead="This page" rest="took the" dim="long way home." />
          <Go />
        </div>
        <p className="not-found-text">The link may be old or mistyped. Head back to the home page to find your way.</p>
      </section>
    </div>
  );
};

export default NotFound;
