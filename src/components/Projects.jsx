import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { FiArrowUpRight, FiGithub } from "react-icons/fi";
import { projects } from "../data/portfolio";
import Reveal from "./Reveal";

const projectNotes = {
  Varsaa: {
    discipline: "Climate data / Risk modelling",
    headline: "A rainfall index with real-world stakes.",
    visualLabel: "Jalaun, Uttar Pradesh · 1981—2024",
  },
  Juror: {
    discipline: "Applied AI / Evaluation",
    headline: "A closer look at the model doing the judging.",
    visualLabel: "Local models · 84 real grades",
  },
  Governor: {
    discipline: "Open source / Infrastructure",
    headline: "A rate limiter that keeps its promise.",
    visualLabel: "Node.js · Atomic Redis mode",
  },
};

const syncCaseStudyTransition = (stack, position, lastIndex) => {
  if (!stack) return;
  const segment = Math.min(lastIndex, Math.floor(position));
  const progress = segment === lastIndex ? 0 : Math.min(1, Math.max(0, position - segment));
  const incomingAmount = 1 - progress;
  const glassAmount = Math.sin(Math.PI * progress);
  stack.style.setProperty("--incoming-clip", `${incomingAmount * 100}%`);
  stack.style.setProperty("--incoming-offset", `${18 * incomingAmount}px`);
  stack.style.setProperty("--outgoing-offset", `${progress * -8}px`);
  stack.style.setProperty("--outgoing-blur", `${glassAmount * 4}px`);
  stack.style.setProperty("--glass-opacity", String(glassAmount * 0.62));
};

const Artwork = ({ name }) => {
  if (name === "Varsaa") return (
    <div className="dossier-artwork varsaa-artwork" aria-hidden="true">
      <div className="artwork-topline"><span>VARSAA / RAINFALL INDEX</span><span>01—44</span></div>
      <div className="artwork-sky"><span className="artwork-sun" /><span className="artwork-contour contour-one" /><span className="artwork-contour contour-two" /><span className="artwork-contour contour-three" /></div>
      <div className="artwork-chart">{[35, 53, 43, 68, 48, 82, 57, 73, 94, 63, 78, 100, 70, 87].map((height, i) => <i key={i} style={{ "--bar-height": `${height}%`, "--bar-delay": `${i * 22}ms` }} />)}</div>
      <span className="artwork-caption">CHIRPS SATELLITE RAINFALL · 44 SEASONS</span>
      <span className="artwork-stamp">FIELD<br />STUDY<br /><b>01</b></span>
    </div>
  );

  if (name === "Juror") return (
    <div className="dossier-artwork juror-artwork" aria-hidden="true">
      <div className="artwork-topline"><span>JUROR / EVALUATION LOG</span><span>LOCAL ONLY</span></div>
      <div className="juror-sheet">
        <span className="juror-small-label">RUBRIC CHECK · MODEL 02</span>
        <div className="juror-score"><strong>5.00</strong><span>/ 5</span><i>SELF<br />SCORE</i></div>
        <div className="juror-rule" />
        <div className="juror-lines"><i /><i /><i /></div>
        <div className="juror-flag"><span>!</span> SELF-EVALUATION BIAS DETECTED</div>
      </div>
      <span className="artwork-caption">84 GRADES · OLLAMA · SQLITE</span>
      <span className="artwork-stamp">FIELD<br />STUDY<br /><b>02</b></span>
    </div>
  );

  if (name !== "Governor") return null;

  return (
    <div className="dossier-artwork governor-artwork" aria-hidden="true">
      <div className="artwork-topline"><span>GOVERNOR / REQUEST CONTROL</span><span>ATOMIC</span></div>
      <div className="network-map"><div className="network-core"><span>100</span><small>LIMIT</small></div><i /><i /><i /><i /><i /><b className="network-path path-one" /><b className="network-path path-two" /><b className="network-path path-three" /></div>
      <div className="governor-annotation"><span>500 requests</span><span>→</span><strong>100 admitted</strong></div>
      <span className="artwork-caption">REDIS LUA SCRIPT · DISTRIBUTED MODE</span>
      <span className="artwork-stamp">FIELD<br />STUDY<br /><b>03</b></span>
    </div>
  );
};

const CaseStudyCard = ({ projectIndex, isNext, activeProject }) => {
  const project = projects[projectIndex];
  const note = projectNotes[project.name];
  const inactiveNextCard = isNext && activeProject !== projectIndex;

  return (
    <article
      className={`case-study ${isNext ? "case-study-next" : "case-study-current"}${isNext && activeProject === projectIndex ? " is-announced" : ""}`}
      aria-hidden={inactiveNextCard || undefined}
      aria-labelledby={`case-study-title-${projectIndex}`}
    >
      <div className="case-study-visual">
        <Artwork name={project.name} />
        <p className="case-study-visual-caption">{note.visualLabel}</p>
      </div>
      <div className="case-study-copy">
        <div className="case-study-copy-inner">
          <div className="case-study-kicker"><span>CASE 0{projectIndex + 1}</span><i />{note.discipline}</div>
          <h3 id={`case-study-title-${projectIndex}`}>{project.name}<span>.</span></h3>
          <h4>{note.headline}</h4>
          <p className="case-study-description">{project.blurb}</p>
          <div className="case-study-results">{project.impact?.map((metric) => <div key={metric.label}><strong>{metric.value}</strong><span>{metric.label}</span></div>)}</div>
          <div className="case-study-footer">
            <div className="case-study-tags">{project.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
            <div className="case-study-links">{project.github && <a tabIndex={isNext ? -1 : undefined} href={project.github} target="_blank" rel="noreferrer"><FiGithub /> Source <FiArrowUpRight /></a>}{project.live && <a tabIndex={isNext ? -1 : undefined} href={project.live} target="_blank" rel="noreferrer">Explore <FiArrowUpRight /></a>}</div>
          </div>
        </div>
      </div>
    </article>
  );
};

const Projects = () => {
  const [activeProject, setActiveProject] = useState(0);
  const [segmentIndex, setSegmentIndex] = useState(0);
  const [hasEntered, setHasEntered] = useState(false);
  const casebookRef = useRef(null);
  const caseStudyStackRef = useRef(null);
  const stepRefs = useRef([]);
  const segmentIndexRef = useRef(0);
  const activeProjectRef = useRef(0);
  const visualPositionRef = useRef(0);

  useLayoutEffect(() => {
    syncCaseStudyTransition(caseStudyStackRef.current, visualPositionRef.current, projects.length - 1);
  }, [segmentIndex]);

  useEffect(() => {
    const pin = casebookRef.current;
    if (!pin) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setHasEntered(true);
        observer.unobserve(pin);
      }
    }, { threshold: 0.1 });

    observer.observe(pin);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let animationFrame = 0;

    const updateActiveProject = () => {
      animationFrame = 0;
      const readingLine = window.innerHeight * 0.92;
      const lastIndex = projects.length - 1;
      const markers = stepRefs.current.filter(Boolean);
      const currentIndex = markers.findIndex((step) => {
        if (!step) return false;
        const bounds = step.getBoundingClientRect();
        return bounds.top <= readingLine && bounds.bottom > readingLine;
      });
      let targetPosition = 0;

      if (currentIndex >= 0) {
        const bounds = markers[currentIndex].getBoundingClientRect();
        const withinStep = Math.min(1, Math.max(0, (readingLine - bounds.top) / bounds.height));
        targetPosition = currentIndex === lastIndex ? lastIndex : currentIndex + withinStep;
      } else if (markers.length) {
        const firstBounds = markers[0].getBoundingClientRect();
        const lastBounds = markers[markers.length - 1].getBoundingClientRect();
        targetPosition = readingLine < firstBounds.top ? 0 : lastIndex;
        if (readingLine >= lastBounds.bottom) targetPosition = lastIndex;
      }

      targetPosition = Math.min(lastIndex, Math.max(0, targetPosition));
      const difference = targetPosition - visualPositionRef.current;
      const position = Math.abs(difference) < 0.001
        ? targetPosition
        : visualPositionRef.current + Math.sign(difference) * Math.min(Math.abs(difference) * 0.3, 0.1);
      visualPositionRef.current = position;
      const nextSegment = Math.min(lastIndex, Math.floor(position));
      const nextActive = Math.min(lastIndex, Math.round(position));

      if (segmentIndexRef.current === nextSegment) {
        syncCaseStudyTransition(caseStudyStackRef.current, position, lastIndex);
      }

      if (segmentIndexRef.current !== nextSegment) {
        segmentIndexRef.current = nextSegment;
        setSegmentIndex(nextSegment);
      }
      if (activeProjectRef.current !== nextActive) {
        activeProjectRef.current = nextActive;
        setActiveProject(nextActive);
      }

      if (Math.abs(targetPosition - position) > 0.001) {
        animationFrame = window.requestAnimationFrame(updateActiveProject);
      }
    };

    const scheduleUpdate = () => {
      if (!animationFrame) animationFrame = window.requestAnimationFrame(updateActiveProject);
    };

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    scheduleUpdate();

    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      window.cancelAnimationFrame(animationFrame);
    };
  }, []);

  return (
    <section id="projects" className="projects-section casebook-section">
      <div className="container-x casebook-intro">
        <Reveal className="casebook-heading">
          <div className="casebook-overline"><span>02</span><span>Selected work</span><i /><span>Things built with intent</span></div>
          <h2>Curiosity, made <em>tangible.</em></h2>
          <p>A few independent projects where the interesting part was the problem itself.</p>
        </Reveal>
      </div>

      <div ref={casebookRef} className={`casebook-pin container-x ${hasEntered ? "is-entered" : ""}`}>
        <div className="casebook-nav" role="group" aria-label="Project progress">
          <ol className="casebook-tabs">
            {projects.map((item, index) => (
              <li key={item.name} className={activeProject === index ? "is-current" : ""} aria-current={activeProject === index ? "step" : undefined}>
                <span>0{index + 1}</span>{item.name}<i />
              </li>
            ))}
          </ol>
          <span className="casebook-count" aria-live="polite">0{activeProject + 1} <i>/</i> 0{projects.length}</span>
        </div>

        <div ref={caseStudyStackRef} className="case-study-stack">
          {[segmentIndex, segmentIndex + 1]
            .filter((projectIndex) => projectIndex < projects.length)
            .map((projectIndex) => (
              <CaseStudyCard
                key={projectIndex}
                projectIndex={projectIndex}
                isNext={projectIndex !== segmentIndex}
                activeProject={activeProject}
              />
            ))}
        </div>
        <div className="casebook-bottomline"><span>Independent work · 2024—26</span><span>Scroll to move through the casebook ↓</span></div>
      </div>

      <div className="casebook-scroll-steps" aria-hidden="true">
        {projects.map((project, index) => {
          return (
            <div key={project.name} ref={(element) => { stepRefs.current[index] = element; }} data-project-index={index} className="casebook-scroll-step" />
          );
        })}
      </div>
    </section>
  );
};

export default Projects;
