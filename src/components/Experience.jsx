import { FiArrowUpRight } from "react-icons/fi";
import { experiences, leadership } from "../data/portfolio";
import SectionHeading from "./SectionHeading";
import Reveal from "./Reveal";

const Experience = () => (
  <section id="work" className="work-section container-x section-space">
    <SectionHeading index="03" eyebrow="The work so far" title={<>Built with intent.<br /><span className="accent-italic">Grown through people.</span></>} />
    <div className="work-timeline">
      {experiences.map((exp, i) => (
        <Reveal key={exp.company} delay={i * 90} className="work-entry">
          <div className="work-date"><span>0{i + 1}</span><p>{exp.period}</p></div>
          <div className="work-main"><div className="work-titleline"><div><h3>{exp.role}</h3><a href={exp.url} target="_blank" rel="noreferrer">{exp.company}<FiArrowUpRight /></a></div><span>{exp.location}</span></div><p className="work-summary">{exp.summary}</p><ul>{exp.highlights.map((point, j) => <li key={j}>{point}</li>)}</ul><div className="work-tags">{exp.tags.map((tag) => <span key={tag}>{tag}</span>)}</div></div>
        </Reveal>
      ))}
    </div>
    <Reveal className="community-strip" delay={130}><div><span className="community-label">Beyond the day job</span><h3>Build communities.<br /><i>Share what you know.</i></h3></div><div className="community-items">{leadership.map((item) => <article key={item.role}><span>{item.period}</span><strong>{item.role}</strong><small>{item.note}</small></article>)}</div></Reveal>
  </section>
);
export default Experience;
