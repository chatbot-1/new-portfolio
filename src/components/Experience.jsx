import { FiArrowUpRight } from "react-icons/fi";
import { experiences, leadership, profile } from "../data/portfolio";

const Experience = () => (
  <section id="experience" className="section" data-nav="dark">
    <div className="wrap layout">
      <h2 className="section-label">Experience</h2>

      <div className="layout-main">
        <ol className="roles">
          {experiences.map((exp) => (
            <li key={exp.company} className="role">
              <p className="role-year" aria-hidden="true">{exp.start}</p>
              <div className="role-body">
                <h3 className="role-title">
                  {exp.role}
                  <a href={exp.url} target="_blank" rel="noreferrer">
                    {exp.company} <FiArrowUpRight aria-hidden="true" />
                  </a>
                </h3>
                <p className="role-meta">
                  <span>{exp.period}</span>
                  <span>{exp.location}</span>
                </p>
                <p className="role-summary">{exp.summary}</p>

                {exp.metrics && (
                  <dl className="role-metrics">
                    {exp.metrics.map((metric) => (
                      <div key={metric.label}>
                        <dt>{metric.label}</dt>
                        <dd>{metric.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}

                <ul className="role-points">
                  {exp.highlights.map((point) => <li key={point.slice(0, 32)}>{point}</li>)}
                </ul>
                <ul className="tags" aria-label="Tools">
                  {exp.tags.map((tag) => <li key={tag}>{tag}</li>)}
                </ul>
              </div>
            </li>
          ))}
        </ol>

        <div className="sub-grid">
          <div>
            <h3 className="sub-label">Leadership</h3>
            <ul className="plain-list">
              {leadership.map((item) => (
                <li key={item.role}>
                  <p className="plain-title">{item.role}</p>
                  <p className="plain-meta">{item.org}, {item.period}</p>
                  <p>{item.note}</p>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="sub-label">Education</h3>
            <ul className="plain-list">
              <li>
                <p className="plain-title">{profile.education.degree}</p>
                <p className="plain-meta">{profile.education.school}, {profile.education.period}</p>
                <p>{profile.education.location}</p>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  </section>
);

export default Experience;
