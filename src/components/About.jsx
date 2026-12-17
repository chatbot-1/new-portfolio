import { useEffect, useRef, useState } from "react";
import { profile, quickFacts } from "../data/portfolio";
import SpiritBoard from "./SpiritBoard";

const About = () => {
  const statementRef = useRef(null);
  const [lit, setLit] = useState(false);

  // The statement flickers on, word by word, like a failing light, once it's in view.
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setLit(true);
      observer.disconnect();
    }, { threshold: 0.6 });
    observer.observe(statementRef.current);
    return () => observer.disconnect();
  }, []);

  const words = profile.statement.split(" ");

  return (
    <section id="about" className="section" data-nav="dark">
      <div className="wrap layout">
        <h2 className="section-label">About</h2>
        <div className="layout-main">
          <p ref={statementRef} className={`statement${lit ? " is-lit" : ""}`}>
            <span className="visually-hidden">{profile.statement}</span>
            <span aria-hidden="true">
              {words.map((word, i) => (
                <span key={`${word}-${i}`}>
                  <span className="flicker" style={{ "--d": `${(((i * 7) % 5) * 0.14 + i * 0.06).toFixed(2)}s` }}>
                    {word}
                  </span>
                  {i < words.length - 1 ? " " : ""}
                </span>
              ))}
            </span>
          </p>

          <div className="about-grid">
            <SpiritBoard />

            <div className="about-copy">
              {profile.about.map((paragraph) => <p key={paragraph.slice(0, 24)}>{paragraph}</p>)}
              <dl className="facts">
                {quickFacts.map((fact) => (
                  <div key={fact.label}>
                    <dt>{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default About;
