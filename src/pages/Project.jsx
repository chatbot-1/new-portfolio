import { useEffect, useState } from "react";
import { FiArrowLeft, FiArrowRight, FiChevronDown, FiGithub, FiGlobe, FiShare2 } from "react-icons/fi";
import { Link, useParams } from "react-router-dom";
import { demos } from "../components/demos";
import { Chips, StatusTag } from "../components/ui/bits";
import { ProjectIcon } from "../components/ui/icons";
import Marquee from "../components/ui/Marquee";
import { projectBySlug, projects } from "../data/portfolio";
import { usePageTitle, useReveal } from "../lib/hooks";
import NotFound from "./NotFound";

const ShareButton = ({ project }) => {
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!note) return undefined;
    const id = setTimeout(() => setNote(""), 2200);
    return () => clearTimeout(id);
  }, [note]);

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: project.name, text: project.tagline, url });
      } catch {
        // Closing the share sheet is not an error worth showing.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setNote("Link copied");
    } catch {
      setNote("Copy the address bar to share");
    }
  };

  return (
    <>
      <button type="button" className="pill" onClick={share}>
        <FiShare2 aria-hidden="true" /> {note || "Share"}
      </button>
      <span className="visually-hidden" aria-live="polite">{note}</span>
    </>
  );
};

const Project = () => {
  const { slug } = useParams();
  const project = projectBySlug(slug);
  usePageTitle(project?.name || "Not found");
  const [featuresOpen, setFeaturesOpen] = useState(true);
  useReveal([slug]);

  if (!project) return <NotFound />;

  const Demo = demos[project.demo];
  const index = projects.indexOf(project);
  const prev = projects[(index - 1 + projects.length) % projects.length];
  const next = projects[(index + 1) % projects.length];

  return (
    <article className="container page project" key={project.slug}>
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span aria-hidden="true">/</span>
        <Link to="/works">Works</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{project.name}</span>
      </nav>

      <header className="project-head" data-reveal>
        <h1 className="project-title"><ProjectIcon icon={project.icon} size="md" /> {project.name}</h1>
        <p className="project-tagline">{project.tagline}</p>
        <div className="project-actions">
          <StatusTag status={project.status} />
          <div className="project-pills">
            {project.live && (
              <a className="pill" href={project.live} target="_blank" rel="noreferrer">
                <FiGlobe aria-hidden="true" /> {project.liveText}
              </a>
            )}
            {project.github && (
              <a className="pill" href={project.github} target="_blank" rel="noreferrer">
                <FiGithub aria-hidden="true" /> GitHub
              </a>
            )}
            <ShareButton project={project} />
          </div>
        </div>
      </header>

      {Demo && (
        <div className="screen screen-full" data-reveal>
          <Demo />
        </div>
      )}

      <Chips items={[...project.tags, ...project.keywords]} label="Topics" className="project-chips" />

      <p className="callout">{project.discipline}</p>

      <div className="prose">
        <p className="prose-lead">{project.headline}</p>
        <p>{project.blurb}</p>
      </div>

      <dl className="stat-row stat-row-wide" data-reveal>
        {project.impact.map((metric) => (
          <div key={metric.label} className="stat">
            <dd>{metric.value}</dd>
            <dt>{metric.label}</dt>
          </div>
        ))}
      </dl>

      <Marquee items={project.flow} label="How it works" separator="→" speed={Math.max(24, project.flow.length * 6)} className="flow" />

      <section className="project-section" aria-labelledby="stack-title" data-reveal>
        <h2 id="stack-title" className="section-heading">Tech stack</h2>
        <div className="stack-table">
          {project.stack.map((row) => (
            <div key={row.group} className="stack-row">
              <h3>{row.group}</h3>
              <Chips items={row.items} label={row.group} />
            </div>
          ))}
        </div>
      </section>

      <section className="project-section" aria-labelledby="features-title" data-reveal>
        <h2 id="features-title" className="section-heading">Highlights</h2>
        <div className={`feature ${featuresOpen ? "is-open" : ""}`}>
          <button type="button" className="feature-head" aria-expanded={featuresOpen} aria-controls="features-body" onClick={() => setFeaturesOpen((v) => !v)}>
            What it does
            <span className="role-chevron" aria-hidden="true"><FiChevronDown /></span>
          </button>
          <div id="features-body" className="role-body">
            <div className="role-inner">
              <ul className="feature-list">
                {project.highlights.map((point) => <li key={point}>{point}</li>)}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <nav className="pager" aria-label="More projects">
        <Link className="pill pill-lg" to={`/works/${prev.slug}`}>
          <FiArrowLeft aria-hidden="true" /> <span><small>Previous project</small>{prev.name}</span>
        </Link>
        <Link className="pill pill-lg pager-next" to={`/works/${next.slug}`}>
          <span><small>Next project</small>{next.name}</span> <FiArrowRight aria-hidden="true" />
        </Link>
      </nav>
    </article>
  );
};

export default Project;
