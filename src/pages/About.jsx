import { useId, useState } from "react";
import { FiArrowUpRight, FiAward, FiBookOpen, FiChevronDown, FiGlobe, FiUsers } from "react-icons/fi";
import { Link } from "react-router-dom";
import DotPortrait from "../components/art/DotPortrait";
import GithubGraph from "../components/GithubGraph";
import { Chips, Go, Hang, NameMark, SplitTitle } from "../components/ui/bits";
import { SocialIcon } from "../components/ui/icons";
import Marquee from "../components/ui/Marquee";
import { experiences, leadership, profile, skillGroups, socialBy } from "../data/portfolio";
import { usePageTitle, useReveal } from "../lib/hooks";

const leadershipIcons = [FiUsers, FiAward, FiUsers];

const Role = ({ exp, open, onToggle }) => {
  const id = useId();
  return (
    <li className={`role ${open ? "is-open" : ""}`}>
      <button type="button" className="role-head" aria-expanded={open} aria-controls={`${id}-body`} onClick={onToggle}>
        <span className="company-logo" aria-hidden="true">{exp.company.charAt(0)}</span>
        <span className="role-who">
          <span className="role-company">{exp.company}</span>
          <span className="role-title">{exp.role}</span>
        </span>
        <span className="role-when">
          <span>{exp.period}</span>
          <span>{exp.location}</span>
        </span>
        <span className="role-chevron" aria-hidden="true"><FiChevronDown /></span>
      </button>
      <div id={`${id}-body`} className="role-body" role="region" aria-label={`${exp.role}, ${exp.company}`}>
        <div className="role-inner">
          <p className="sub-label">Technologies</p>
          <Chips items={exp.tags} label="Technologies" />

          {exp.metrics && (
            <dl className="stat-row">
              {exp.metrics.map((metric) => (
                <div key={metric.label} className="stat">
                  <dd>{metric.value}</dd>
                  <dt>{metric.label}</dt>
                </div>
              ))}
            </dl>
          )}

          <p className="sub-label">What I worked on</p>
          <p className="role-summary">{exp.summary}</p>
          <ul className="role-points">
            {exp.highlights.map((point) => <li key={point.slice(0, 32)}>{point}</li>)}
          </ul>
          {exp.url && (
            <a className="pill" href={exp.url} target="_blank" rel="noreferrer">
              <FiGlobe aria-hidden="true" /> {exp.company} <FiArrowUpRight aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </li>
  );
};

const About = () => {
  usePageTitle("About");
  useReveal();
  const [open, setOpen] = useState(0);
  const linkedin = socialBy("linkedin");
  const x = socialBy("x");

  return (
    <div className="container page about">
      <div className="about-top">
        <div className="portrait-card" data-reveal>
          <DotPortrait label={`${profile.name}, drawn in dots`} />
        </div>
        <section className="card about-card" aria-labelledby="about-name" data-reveal data-reveal-delay="80">
          <Hang side="right" />
          <h1 id="about-name" className="about-name">{profile.name} <NameMark /></h1>
          <p className="about-role">
            {profile.role}
            <a className="pill" href={profile.companyUrl} target="_blank" rel="noreferrer">
              <span className="company-logo company-logo-xs" aria-hidden="true">E</span> {profile.company}
            </a>
          </p>
          <p className="about-focus">
            {profile.focusAreas.map((area, i) => (
              <span key={area}>{i > 0 && <span className="square-sep" aria-hidden="true" />}{area}</span>
            ))}
          </p>
          <p className="about-statement">{profile.statement}</p>
          {profile.about.map((paragraph) => <p key={paragraph.slice(0, 24)} className="about-copy">{paragraph}</p>)}
        </section>
      </div>

      <section className="card panel" aria-labelledby="skills-title" data-reveal>
        <h2 id="skills-title" className="panel-label">Skills &amp; technologies</h2>
        <div className="skill-table">
          {skillGroups.map((group, i) => (
            <div key={group.title} className="skill-row">
              <h3>{group.title}</h3>
              <Marquee items={group.items} label={group.title} reverse={i % 2 === 1} speed={Math.max(28, group.items.length * 5)} />
            </div>
          ))}
        </div>
      </section>

      <section className="card panel" aria-labelledby="community-title" data-reveal>
        <h2 id="community-title" className="panel-label">Community &amp; leadership</h2>
        <ul className="lead-grid">
          {leadership.map((item, i) => {
            const Icon = leadershipIcons[i] || FiUsers;
            return (
              <li key={item.role} className="inset-card lead-card">
                <span className="project-icon project-icon-md" aria-hidden="true"><Icon /></span>
                <p className="lead-period">{item.period}</p>
                <h3>{item.role}</h3>
                <p className="lead-org">{item.org}</p>
                <p className="lead-note">{item.note}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section id="experience" className="card panel" aria-labelledby="experience-title" data-reveal>
        <h2 id="experience-title" className="panel-label">Experience</h2>
        <ol className="roles">
          {experiences.map((exp, i) => (
            <Role key={exp.company} exp={exp} open={open === i} onToggle={() => setOpen(open === i ? -1 : i)} />
          ))}
        </ol>
      </section>

      <section className="card panel" aria-labelledby="education-title" data-reveal>
        <h2 id="education-title" className="panel-label">Education</h2>
        <div className="inset-card edu">
          <span className="project-icon project-icon-md" aria-hidden="true"><FiBookOpen /></span>
          <div>
            <h3>{profile.education.degree}</h3>
            <p>{profile.education.school}, {profile.education.location}</p>
          </div>
          <p className="edu-period">{profile.education.period}</p>
        </div>
      </section>

      <GithubGraph />

      <div className="trio">
        <article className="card profiles-card" data-reveal>
          <div className="profiles-icons">
            <a className="icon-circle icon-circle-lg" href={linkedin.url} target="_blank" rel="noreferrer" aria-label="LinkedIn">
              <SocialIcon icon="linkedin" />
            </a>
            <a className="icon-circle icon-circle-lg" href={x.url} target="_blank" rel="noreferrer" aria-label="X">
              <SocialIcon icon="x" />
            </a>
          </div>
          <div className="card-foot">
            <div>
              <p className="eyebrow">Stay in touch</p>
              <h2 className="card-title">Profiles</h2>
            </div>
          </div>
        </article>
        <article className="card cta-card" data-reveal data-reveal-delay="80">
          <Link className="card-link" to="/contact" aria-label="Let’s work together." />
          <Hang />
          <div className="card-foot">
            <SplitTitle lead="Let’s" rest="work" dim="together." />
            <Go />
          </div>
        </article>
        <article className="card story-card" data-reveal data-reveal-delay="160">
          <Link className="card-link" to="/works" aria-label="Things I’ve built" />
          <p className="dot-word" aria-hidden="true">My Work</p>
          <div className="card-foot">
            <div>
              <p className="eyebrow">Projects</p>
              <h2 className="card-title">Things I’ve built</h2>
            </div>
            <Go />
          </div>
        </article>
      </div>
    </div>
  );
};

export default About;
