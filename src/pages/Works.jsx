import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { demos } from "../components/demos";
import { Go, StatusTag } from "../components/ui/bits";
import { projects, workFilters } from "../data/portfolio";
import { usePageTitle, useReveal } from "../lib/hooks";

/** The filter lives in the URL (?type=ai), so a filtered view can be shared. */
const slugOf = (filter) => filter.toLowerCase().replace(/[^a-z]+/g, "-");

const Works = () => {
  usePageTitle("Works");
  const [params, setParams] = useSearchParams();
  const active = workFilters.find((filter) => slugOf(filter) === params.get("type")) || "All";
  const shown = useMemo(
    () => (active === "All" ? projects : projects.filter((project) => project.filters.includes(active))),
    [active],
  );
  useReveal([active]);

  return (
    <div className="container page works">
      <header className="page-head" data-reveal>
        <h1 className="page-title">Works</h1>
        <div className="tabs" role="group" aria-label="Filter projects">
          {workFilters.map((filter) => (
            <button
              key={filter}
              type="button"
              className={`tab ${active === filter ? "is-active" : ""}`}
              aria-pressed={active === filter}
              onClick={() => setParams(filter === "All" ? {} : { type: slugOf(filter) }, { replace: true })}
            >
              {filter}
            </button>
          ))}
        </div>
      </header>

      <ul className="work-grid">
        {shown.map((project, i) => {
          const Demo = demos[project.demo];
          return (
            <li key={project.slug} className="card work-card" data-reveal data-reveal-delay={i * 70}>
              <Link className="card-link" to={`/works/${project.slug}`} aria-label={`${project.name}, project details`} />
              <div className="screen" aria-hidden="true">
                <div className="screen-glass">{Demo && <Demo compact />}</div>
              </div>
              <div className="card-foot">
                <div className="work-card-title">
                  <h2>{project.name}</h2>
                  <StatusTag status={project.status} />
                </div>
                <Go />
              </div>
              <p className="work-card-text">{project.tagline}</p>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default Works;
