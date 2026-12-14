import { profile } from "../data/portfolio";
import Reveal from "./Reveal";

const About = () => (
  <section id="about" className="about-section">
    <div className="container-x about-layout">
      <Reveal className="about-label"><span>01</span><p>A bit about me</p><i /></Reveal>
      <Reveal as="h2" delay={70} className="about-statement">I like making complex things feel <span>clear, useful, and human.</span></Reveal>
      <Reveal className="about-detail" delay={140}>
        <p>{profile.about[0]}</p>
        <a href="#work">More about my path <span>↘</span></a>
      </Reveal>
      <Reveal className="about-stats" delay={200}>
        <div><strong>60<span>K+</span></strong><small>student answers processed</small></div>
        <div><strong>97<span>%</span></strong><small>grading accuracy</small></div>
        <div><strong>2<span>M</span></strong><small>ops/sec benchmarked</small></div>
      </Reveal>
    </div>
  </section>
);
export default About;
