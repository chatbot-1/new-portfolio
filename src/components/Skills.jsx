import { FiArrowUpRight } from "react-icons/fi";
import { skillGroups } from "../data/portfolio";
import Reveal from "./Reveal";

const groupItems = Object.fromEntries(skillGroups.map((group) => [group.title, group.items]));

const practices = [
  {
    number: "01",
    verb: "BUILD",
    title: "Products & systems",
    description: "Turn a useful idea into software people can rely on.",
    example: "At Ednius, I work across the stack on an AI-powered grading platform.",
    className: "build",
    items: [...groupItems.Languages, ...groupItems["Tools & Cloud"]],
  },
  {
    number: "02",
    verb: "INVESTIGATE",
    title: "Data & signals",
    description: "Find the useful pattern in messy, real-world information.",
    example: "In Juror, I examined 84 real grades to see how a local model judged its own work.",
    className: "investigate",
    items: groupItems["Data & Analysis"],
  },
  {
    number: "03",
    verb: "MODEL",
    title: "Uncertainty & risk",
    description: "Test assumptions and understand the outcomes they leave behind.",
    example: "In Varsaa, I back-tested rainfall triggers across 44 seasons and measured basis risk.",
    className: "model",
    items: [...groupItems["Statistics & Modelling"], ...groupItems["Insurance & Climate"]],
  },
];

const SkillDiagram = ({ type }) => {
  if (type === "build") {
    return (
      <div className="skill-diagram skill-diagram-build" aria-hidden="true">
        <div className="diagram-window"><span /><span /><span /><i /><i /><i /><b /></div>
        <div className="diagram-flow"><i /><i /><i /></div>
        <div className="diagram-stack"><i /><i /><i /><i /></div>
        <span className="diagram-caption">IDEA → RELIABLE SOFTWARE</span>
      </div>
    );
  }

  if (type === "investigate") {
    return (
      <div className="skill-diagram skill-diagram-investigate" aria-hidden="true">
        <div className="signal-grid"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
        <svg viewBox="0 0 260 100" preserveAspectRatio="none"><path d="M4 76 C30 70 36 38 62 48 S91 84 115 55 S153 23 174 40 S204 69 226 28 S246 22 256 16" /></svg>
        <span className="diagram-caption">NOISE → USEFUL SIGNAL</span>
      </div>
    );
  }

  return (
    <div className="skill-diagram skill-diagram-model" aria-hidden="true">
      <svg viewBox="0 0 260 100" preserveAspectRatio="none"><path className="model-band" d="M10 87 C45 84 55 73 81 42 C99 20 112 12 130 11 C150 12 163 23 180 48 C200 77 222 85 250 88 L250 95 L10 95 Z" /><path className="model-curve" d="M10 87 C45 84 55 73 81 42 C99 20 112 12 130 11 C150 12 163 23 180 48 C200 77 222 85 250 88" /></svg>
      <i className="model-marker model-marker-one" /><i className="model-marker model-marker-two" />
      <span className="diagram-caption">ASSUMPTION → OUTCOME</span>
    </div>
  );
};

const Skills = () => (
  <section id="skills" className="skills-section section-space">
    <div className="container-x">
      <Reveal className="skills-intro">
        <div className="skills-heading">
          <div className="skills-overline"><span>04</span><i /> HOW I WORK</div>
          <h2>The tools are different.<br /><em>The curiosity is constant.</em></h2>
        </div>
        <p className="skills-intro-note">A question often takes me across disciplines. This is the path I follow: build something useful, find the signal, understand the risk.</p>
      </Reveal>

      <div className="skill-path">
        <div className="skill-path-rule" aria-hidden="true"><i /><i /><i /></div>
        <div className="skill-stage-grid">
          {practices.map((practice, index) => (
            <Reveal key={practice.number} delay={index * 90} as="article" className={`skill-stage skill-stage-${practice.className}`}>
              <SkillDiagram type={practice.className} />
              <div className="skill-stage-kicker"><span>{practice.number}</span><i /> {practice.verb}</div>
              <h3>{practice.title}</h3>
              <p className="skill-stage-description">{practice.description}</p>
              <div className="skill-stage-example"><span>IN PRACTICE</span><p>{practice.example}</p></div>
              <div className="skill-stage-toolkit">
                <span>TOOLS & METHODS</span>
                <ul aria-label={`${practice.title} tools and methods`}>
                  {practice.items.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
            </Reveal>
          ))}
        </div>
      </div>

      <div className="skills-signoff">
        <span>THE THROUGH LINE</span><i />
        <p>Make complex things <em>clearer.</em></p>
        <a href="#projects">See the work <FiArrowUpRight /></a>
      </div>
    </div>
  </section>
);

export default Skills;
