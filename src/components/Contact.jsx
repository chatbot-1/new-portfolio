import { FiArrowDownRight, FiArrowUpRight } from "react-icons/fi";
import { profile, socials } from "../data/portfolio";
import Reveal from "./Reveal";

const Contact = () => (
  <section id="contact" className="contact-section contact-finale">
    <div className="container-x contact-inner">
      <Reveal className="contact-overline">
        <span><i>06</i> / SAY HELLO</span>
        <span className="contact-status"><i />{profile.availability}</span>
      </Reveal>

      <div className="contact-main">
        <Reveal className="contact-copy" delay={60}>
          <span className="contact-kicker">GOOD WORK STARTS WITH A CONVERSATION</span>
          <h2>Have a good<br />one in <em>mind?</em></h2>
          <p>Have a project, a tricky problem, or just want to compare notes? I’d be glad to hear from you.</p>
        </Reveal>

        <Reveal className="contact-card-wrap" delay={130}>
          <a className="contact-mail-card" href={`mailto:${profile.email}`}>
            <span className="contact-card-top"><span>EMAIL / DIRECT</span><FiArrowUpRight /></span>
            <span className="contact-card-label">The best way to reach me</span>
            <strong>{profile.email}</strong>
            <span className="contact-card-action">Start a conversation <FiArrowDownRight /></span>
          </a>
        </Reveal>
      </div>

      <div className="contact-social-rail">
        <span className="contact-social-label">OR FIND ME AROUND THE INTERNET</span>
        <div className="contact-socials">
          {socials.map((social, index) => (
            <a key={social.name} href={social.url} target="_blank" rel="noreferrer">
              <span>0{index + 1}</span>{social.name}<FiArrowUpRight />
            </a>
          ))}
          <a href={profile.resumeUrl} target="_blank" rel="noreferrer"><span>↗</span>Résumé<FiArrowUpRight /></a>
        </div>
      </div>
    </div>
  </section>
);

export default Contact;
