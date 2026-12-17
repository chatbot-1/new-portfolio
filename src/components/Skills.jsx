import { practices, skillGroups } from "../data/portfolio";
import PracticeArt from "./PracticeArt";

const groupItems = Object.fromEntries(skillGroups.map((group) => [group.title, group.items]));

const artLabels = {
  build: "Dots resolving into the outline of an app window",
  signal: "Scattered dots resolving into a clean wave",
  risk: "Dots resolving into a distribution, with the tail past a threshold filled in",
};

const Practice = ({ practice }) => (
  <article className="practice" data-practice>
    <div className="practice-art">
      <PracticeArt shape={practice.art} label={artLabels[practice.art]} />
    </div>

    <h3 className="practice-title">{practice.title}</h3>
    <p className="practice-subtitle">{practice.subtitle}</p>
    <p className="practice-desc">{practice.description}</p>

    <div className="practice-example">
      <p>{practice.example}</p>
      <a className="text-link" href={practice.link.href}>{practice.link.label}</a>
    </div>

    <div className="practice-tools">
      {practice.groups.map((title) => (
        <div key={title}>
          <h4>{title}</h4>
          <ul>
            {groupItems[title].map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
      ))}
    </div>
  </article>
);

const Skills = () => (
  <section id="skills" className="section" data-nav="dark">
    <div className="wrap">
      <div className="layout">
        <h2 className="section-label">Skills</h2>
        <p className="layout-main section-lede">
          A question often takes me across disciplines. This is the path I follow: build something useful, find
          the signal, understand the risk.
        </p>
      </div>
      <div className="practices">
        {practices.map((practice) => <Practice key={practice.art} practice={practice} />)}
      </div>
    </div>
  </section>
);

export default Skills;
