import { FiArrowUpRight, FiGithub } from "react-icons/fi";
import { projects } from "../data/portfolio";
import JudgeDemo from "./demos/JudgeDemo";
import RadarDemo from "./demos/RadarDemo";
import RainfallDemo from "./demos/RainfallDemo";
import RateLimitDemo from "./demos/RateLimitDemo";

const demos = { rainfall: RainfallDemo, judge: JudgeDemo, ratelimit: RateLimitDemo, radar: RadarDemo };

const Project = ({ project }) => {
  const Demo = demos[project.demo];
  const id = `project-${project.name.toLowerCase()}`;

  return (
    <article className="project" aria-labelledby={id}>
      <header className="project-head">
        <h3 id={id} className="project-name">{project.name}</h3>
        <p className="project-discipline">{project.discipline}</p>
      </header>

      <div className="project-body">
        {Demo && <Demo />}

        <div className="project-info">
          <p className="project-headline">{project.headline}</p>
          <p className="project-blurb">{project.blurb}</p>

          <dl className="project-impact">
            {project.impact.map((metric) => (
              <div key={metric.label}>
                <dt>{metric.label}</dt>
                <dd>{metric.value}</dd>
              </div>
            ))}
          </dl>

          <ul className="tags" aria-label="Built with">
            {project.tags.map((tag) => <li key={tag}>{tag}</li>)}
          </ul>

          {(project.github || project.live) && (
            <p className="project-links">
              {project.github && (
                <a className="text-link" href={project.github} target="_blank" rel="noreferrer">
                  <FiGithub aria-hidden="true" /> Source on GitHub <FiArrowUpRight aria-hidden="true" />
                </a>
              )}
              {project.live && (
                <a className="text-link" href={project.live} target="_blank" rel="noreferrer">
                  {project.liveText} <FiArrowUpRight aria-hidden="true" />
                </a>
              )}
            </p>
          )}
        </div>
      </div>
    </article>
  );
};

const Work = () => (
  <section id="work" className="section work" data-nav="dark">
    <div className="wrap">
      <div className="layout work-intro">
        <h2 className="section-label">Selected work</h2>
        <p className="layout-main section-lede">
          Four independent projects where the interesting part was the problem itself. Each one runs a small
          live version of its core idea below.
        </p>
      </div>
      {projects.map((project) => <Project key={project.name} project={project} />)}
    </div>
  </section>
);

export default Work;
