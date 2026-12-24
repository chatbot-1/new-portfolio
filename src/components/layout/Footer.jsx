import { Fragment } from "react";
import { Link } from "react-router-dom";
import { navLinks, profile, socials } from "../../data/portfolio";
import { LogoMark } from "../ui/bits";
import { SocialIcon } from "../ui/icons";
import ProfilePill from "../ui/ProfilePill";

const elsewhere = [
  ...socials.map((social) => ({ name: social.name, url: social.url, icon: social.icon })),
  { name: "Email", url: `mailto:${profile.email}`, icon: "email" },
  { name: "Résumé", url: profile.resumeUrl, icon: "resume" },
];

const Footer = () => (
  <footer className="footer">
    <div className="footer-shell">
      <div className="footer-head">
        <Link className="footer-logo" to="/" aria-label={`${profile.name}, home`}>
          <LogoMark size={30} />
        </Link>
        <ProfilePill />
      </div>

      <nav className="footer-links" aria-label="Footer">
        {navLinks.map((link, i) => (
          <Fragment key={link.to}>
            {i > 0 && <span className="footer-dot" aria-hidden="true" />}
            <Link to={link.to}>{link.label}</Link>
          </Fragment>
        ))}
      </nav>

      <ul className="footer-socials" aria-label="Elsewhere">
        {elsewhere.map((item) => (
          <li key={item.name}>
            <a href={item.url} target={item.icon === "email" ? undefined : "_blank"} rel="noreferrer" aria-label={item.name} title={item.name}>
              <SocialIcon icon={item.icon} />
            </a>
          </li>
        ))}
      </ul>

      <p className="footer-copy">
        © {new Date().getFullYear()} <strong>{profile.name}</strong> All rights reserved.
      </p>
    </div>
  </footer>
);

export default Footer;
