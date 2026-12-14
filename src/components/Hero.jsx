import { useState } from "react";
import { FiArrowDown, FiArrowDownRight, FiArrowUpRight } from "react-icons/fi";
import profileImg from "../assets/profile.jpg";
import { cloudinaryProfilePhoto } from "../data/media";
import { profile, socials } from "../data/portfolio";
import SocialIcon from "./SocialIcon";
import Reveal from "./Reveal";

const Hero = () => {
  const [portrait, setPortrait] = useState(() => cloudinaryProfilePhoto() || profileImg);

  return (
    <section id="home" className="hero-shell">
      <div className="hero-frame container-x">
        <Reveal className="hero-kicker">
          <span className="status-dot" />
          <span>Software engineer · India</span>
          <span className="hero-kicker-line" />
          <span>Building at Ednius</span>
        </Reveal>

        <div className="hero-layout">
          <div className="hero-copy">
            <Reveal as="p" className="hero-pretitle" delay={40}>Curious by nature. Engineer by craft.</Reveal>
            <Reveal as="h1" className="hero-title" delay={80}>
              Atul<br /><span>Singh<span className="hero-period">.</span></span>
            </Reveal>
            <Reveal as="p" className="hero-description" delay={140}>
              I build thoughtful software and AI products. When I close my laptop, I trade the screen for open roads, running trails, and the saddle.
            </Reveal>
            <Reveal className="hero-actions" delay={200}>
              <a href="#projects" className="hero-cta">Explore my work <FiArrowDownRight /></a>
              <a href="#life" className="hero-text-link">A little about me <FiArrowDown /></a>
            </Reveal>
            <Reveal className="hero-socials" delay={240}>
              {socials.slice(0, 3).map((social) => <a key={social.name} href={social.url} target="_blank" rel="noreferrer" aria-label={social.name}><SocialIcon name={social.icon} /></a>)}
            </Reveal>
          </div>

          <Reveal className="hero-image-wrap" delay={150}>
            <div className="hero-image-backdrop" />
            <img src={portrait} onError={() => setPortrait(profileImg)} alt={`Portrait of ${profile.name}`} className="hero-image" />
            <div className="hero-image-label"><span>Currently</span><strong>Building useful things</strong><FiArrowUpRight /></div>
            <span className="hero-image-index">ALL IN / 001</span>
          </Reveal>
        </div>

        <div className="hero-bottomline"><span>Scroll to explore</span><span>01 / 06</span></div>
      </div>
    </section>
  );
};

export default Hero;
