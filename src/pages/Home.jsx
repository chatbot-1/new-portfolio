import { useEffect, useState } from "react";
import { FiArrowUpRight, FiGithub, FiGlobe } from "react-icons/fi";
import {
  SiExpo,
  SiExpress,
  SiFlask,
  SiLastdotfm,
  SiNodedotjs,
  SiPostgresql,
  SiPython,
  SiReact,
  SiSpotify,
  SiSqlite,
  SiTypescript,
} from "react-icons/si";
import { Link } from "react-router-dom";
import avatar from "../assets/headshot.jpg";
import PracticeArt from "../components/PracticeArt";
import RideArt from "../components/art/RideArt";
import { Go, Hang, NameMark, SplitTitle, StatusTag } from "../components/ui/bits";
import { ProjectIcon, SocialIcon } from "../components/ui/icons";
import Marquee from "../components/ui/Marquee";
import ProfilePill from "../components/ui/ProfilePill";
import SlideToContact from "../components/ui/SlideToContact";
import { VisitorPill } from "../components/wall/Visitors";
import { experiences, profile, projectBySlug, projects, socialBy, spotlightSlug } from "../data/portfolio";
import { prefersReducedMotion, usePageTitle, useReveal } from "../lib/hooks";
import { formatTime, useNow } from "../lib/time";

const StatusBar = () => {
  const now = useNow();
  return (
    <Link className="status-bar" to="/contact" data-reveal>
      <span className="status-dot" aria-hidden="true" />
      {profile.availability}
      <span className="status-bar-sep" aria-hidden="true">·</span>
      <time dateTime={now.toISOString()}>{formatTime(now)}</time> in India
      <FiArrowUpRight aria-hidden="true" />
    </Link>
  );
};

const IntroCard = () => {
  const job = experiences[0];
  return (
    <article className="card intro-card" data-reveal>
      <Link className="card-link" to="/about" aria-label="About me" />
      <div className="intro-top">
        <img className="intro-photo" src={avatar} alt={profile.name} width="132" height="132" />
        <div>
          <p className="eyebrow">{profile.role}.</p>
          <h1 className="intro-name">{profile.name} <NameMark /></h1>
          <p className="intro-lede">
            I build products end to end, from the data model to the deploy ( Full-stack • AI / LLM systems • Cloud )
          </p>
        </div>
      </div>

      <div className="inset-card company">
        <div className="company-head">
          <span className="company-logo" aria-hidden="true">E</span>
          <div className="company-title">
            <p><strong>{profile.company}</strong> <span>{job.role}</span></p>
            <a className="pill lift" href={profile.companyUrl} target="_blank" rel="noreferrer">
              <FiGlobe aria-hidden="true" /> Visit site
            </a>
          </div>
        </div>
        <p className="company-text">{job.summary}</p>
        <div className="company-recent">
          <span>Recent projects :</span>
          <ul>
            {/* The four newest, so the chips stay on one row. */}
            {projects.slice(0, 4).map((project) => (
              <li key={project.slug}>
                <Link className="pill pill-dashed lift" to={`/works/${project.slug}`}>
                  <ProjectIcon icon={project.icon} size="xs" /> {project.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </article>
  );
};

// Logos for the spotlight's "Built with" row, by the names used in a project's `stack`.
const logos = {
  Expo: SiExpo,
  Express: SiExpress,
  Flask: SiFlask,
  "Last.fm": SiLastdotfm,
  "Node.js": SiNodedotjs,
  Postgres: SiPostgresql,
  Python: SiPython,
  React: SiReact,
  "React Native": SiReact,
  Spotify: SiSpotify,
  SQLite: SiSqlite,
  TypeScript: SiTypescript,
};

/** The first six parts of a project's stack that have a logo, in stack order. */
const builtWith = (project) =>
  project.stack
    .flatMap((group) => group.items)
    .filter((name) => logos[name])
    .slice(0, 6)
    .map((name) => ({ Icon: logos[name], name }));

/** The steps of the spotlight project, ticking upward one at a time. */
const StepTicker = ({ steps }) => {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const id = setInterval(() => setIndex((i) => (i + 1) % steps.length), 2200);
    return () => clearInterval(id);
  }, [steps.length]);
  const at = (offset) => steps[(index + offset + steps.length) % steps.length];
  return (
    <ol className="ticker" aria-label="How it works">
      <li className="ticker-item is-past" key={`a-${index}`} aria-hidden="true">{at(-1)}</li>
      <li className="ticker-item is-now" key={`b-${index}`}>{at(0)}</li>
      <li className="ticker-item is-next" key={`c-${index}`} aria-hidden="true">{at(1)}</li>
    </ol>
  );
};

const SpotlightCard = () => {
  const project = projectBySlug(spotlightSlug);
  return (
    <article className="card spotlight" data-reveal data-reveal-delay="80">
      <Link className="card-link" to={`/works/${project.slug}`} aria-label={`${project.name}, project details`} />
      <div className="spotlight-side">
        <div className="spotlight-icons">
          <ProjectIcon icon={project.icon} size="lg" />
          <a className="icon-circle lift" href={project.github} target="_blank" rel="noreferrer" aria-label={`${project.name} on GitHub`}>
            <FiGithub aria-hidden="true" />
          </a>
        </div>
        <p className="spotlight-name">{project.name} <StatusTag status={project.status} /></p>
        <a className="pill lift" href={project.live} target="_blank" rel="noreferrer">
          <FiGlobe aria-hidden="true" /> Open app
        </a>
      </div>
      <div className="spotlight-main">
        <div className="spotlight-top">
          <p className="spotlight-headline">{project.headline}</p>
          <StepTicker steps={project.flow} />
        </div>
        <div className="spotlight-built">
          <p>Built with</p>
          <ul>
            {builtWith(project).map(({ Icon, name }) => (
              <li key={name}><Icon aria-hidden="true" /><span>{name}</span></li>
            ))}
          </ul>
        </div>
      </div>
      <p className="spotlight-foot">Latest project</p>
    </article>
  );
};

const StoryCard = ({ to, word, eyebrow, title, delay }) => (
  <article className="card story-card" data-reveal data-reveal-delay={delay}>
    <Link className="card-link" to={to} aria-label={title} />
    <p className="dot-word" aria-hidden="true">{word}</p>
    <div className="card-foot">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="card-title">{title}</h2>
      </div>
      <Go />
    </div>
  </article>
);

const SocialRow = () => {
  const side = (icons) => icons.map((icon) => {
    const social = icon === "email"
      ? { name: "Email", url: `mailto:${profile.email}` }
      : socialBy(icon);
    return (
      <a key={icon} className="social-pill" href={social.url} target={icon === "email" ? undefined : "_blank"} rel="noreferrer" aria-label={social.name}>
        <span><SocialIcon icon={icon} /> <span className="social-pill-label">{icon === "x" ? "X (Twitter)" : social.name}</span></span>
      </a>
    );
  });
  return (
    <div className="social-row" data-reveal>
      <div className="social-side">{side(["github", "x"])}</div>
      <ProfilePill />
      <div className="social-side">{side(["instagram", "email"])}</div>
    </div>
  );
};

const ArtCard = ({ to, art, eyebrow, title, practice, live, delay }) => (
  <article className="card art-card" data-reveal data-reveal-delay={delay} data-practice={practice || undefined}>
    <Link className="card-link" to={to} aria-label={title} />
    <div className={`art-window${live ? " is-live" : ""}`}>{art}</div>
    <div className="card-foot">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="card-title">{title}</h2>
      </div>
      <Go />
    </div>
  </article>
);

const CtaCard = ({ to, href, lead, rest, dim, delay }) => (
  <article className="card cta-card" data-reveal data-reveal-delay={delay}>
    {href
      ? <a className="card-link" href={href} target="_blank" rel="noreferrer" aria-label={`${lead} ${rest} ${dim}`} />
      : <Link className="card-link" to={to} aria-label={`${lead} ${rest} ${dim}`} />}
    <Hang />
    <div className="card-foot">
      <SplitTitle lead={lead} rest={rest} dim={dim} />
      <Go />
    </div>
  </article>
);

const ProjectsBoard = () => (
  <section className="board" aria-labelledby="board-title" data-reveal>
    <h2 id="board-title" className="board-label">Selected projects</h2>
    <ul className="board-rows">
      {projects.map((project, i) => (
        <li key={project.slug} className="board-row">
          <Link className="card-link" to={`/works/${project.slug}`} aria-label={`${project.name}, project details`} />
          <div className="board-info">
            <ProjectIcon icon={project.icon} size="lg" />
            <div>
              <div className="board-name">
                <h3>{project.name}</h3>
                {project.live && (
                  <a className="pill lift" href={project.live} target="_blank" rel="noreferrer">
                    <FiGlobe aria-hidden="true" /> {project.liveShort}
                  </a>
                )}
                {project.github && (
                  <a className="icon-circle icon-circle-sm lift" href={project.github} target="_blank" rel="noreferrer" aria-label={`${project.name} on GitHub`}>
                    <FiGithub aria-hidden="true" />
                  </a>
                )}
              </div>
              <p>{project.tagline}</p>
            </div>
          </div>
          <div className="board-chips" aria-hidden="true">
            <Marquee items={[...project.tags, ...project.keywords]} speed={46 + i * 4} />
            <Marquee items={[...project.keywords, ...project.tags].reverse()} reverse speed={52 + i * 4} />
          </div>
        </li>
      ))}
    </ul>

    <p className="board-label board-label-next">Open to new opportunities ↓</p>
    <div className="board-row board-hire">
      <div className="board-info">
        <span className="project-icon project-icon-lg" aria-hidden="true"><SocialIcon icon="email" /></span>
        <div>
          <h3>Have a role or a project in mind?</h3>
          <p>Have a tricky problem, or just want to compare notes? I’d be glad to hear from you.</p>
        </div>
      </div>
      <div className="board-slide">
        <p>Want to talk?</p>
        <SlideToContact />
      </div>
    </div>
  </section>
);

const Home = () => {
  usePageTitle("");
  useReveal();

  return (
    <div className="container page home">
      <div className="home-top">
        <StatusBar />
        <VisitorPill />
      </div>

      <div className="home-grid">
        <IntroCard />
        <div className="home-right">
          <SpotlightCard />
          <div className="story-pair">
            <StoryCard to="/about" word="My Story" eyebrow="About me" title="The journey" delay="120" />
            <StoryCard to="/works" word="My Work" eyebrow="Projects" title="Things I’ve built" delay="180" />
          </div>
        </div>
      </div>

      <SocialRow />

      <div className="pair">
        <ArtCard
          to="/off-the-clock"
          art={<RideArt />}
          live
          eyebrow="The long way home is usually the better one."
          title="Explore off the clock"
        />
        <ArtCard
          to="/about#experience"
          practice
          art={<PracticeArt shape="build" label="Dots resolving into the outline of an app window" />}
          eyebrow="Build something useful. Find the signal. Understand the risk."
          title="Explore my experience"
          delay="80"
        />
      </div>

      <div className="pair">
        <CtaCard href={profile.resumeUrl} lead="Résumé" rest="worth a" dim="read." />
        <CtaCard to="/contact" lead="Let’s" rest="work" dim="together." delay="80" />
      </div>

      <ProjectsBoard />
    </div>
  );
};

export default Home;
