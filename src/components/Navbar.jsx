import { useEffect, useState } from "react";
import { FiArrowUpRight, FiMenu, FiX } from "react-icons/fi";
import { profile, navLinks } from "../data/portfolio";

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("");
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setScrolled(window.scrollY > 24);
        const scrollable = document.documentElement.scrollHeight - window.innerHeight;
        setProgress(scrollable > 0 ? window.scrollY / scrollable : 0);
      });
    };
    onScroll(); window.addEventListener("scroll", onScroll, { passive: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", onScroll); };
  }, []);
  useEffect(() => {
    const sections = navLinks.map(({ id }) => document.getElementById(id)).filter(Boolean);
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => { if (entry.isIntersecting) setActive(entry.target.id); });
    }, { rootMargin: "-24% 0px -65% 0px", threshold: 0 });
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);
  const close = () => setOpen(false);
  return (
    <header className={`site-header ${scrolled ? "site-header-scrolled" : ""}`}>
      <span className="reading-progress" style={{ transform: `scaleX(${progress})` }} aria-hidden="true" />
      <div className="site-nav container-x">
        <a href="#home" className="brand-mark" onClick={close}><span>AS</span><i>.</i></a>
        <nav className="desktop-nav" aria-label="Main navigation">{navLinks.map((link) => <a key={link.id} href={`#${link.id}`} className={active === link.id ? "is-active" : ""} aria-current={active === link.id ? "location" : undefined}>{link.label}</a>)}</nav>
        <div className="nav-actions">
          <a className="nav-resume" href={profile.resumeUrl} target="_blank" rel="noreferrer">Résumé <FiArrowUpRight /></a>
          <button className="nav-menu-toggle" type="button" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>{open ? <FiX /> : <FiMenu />}</button>
        </div>
      </div>
      <div className={`mobile-nav ${open ? "mobile-nav-open" : ""}`}>
        {navLinks.map((link, i) => <a key={link.id} href={`#${link.id}`} onClick={close} className={active === link.id ? "is-active" : ""}><span>0{i + 1}</span>{link.label}<FiArrowUpRight /></a>)}
        <a href={profile.resumeUrl} target="_blank" rel="noreferrer" onClick={close}><span>↗</span>Résumé<FiArrowUpRight /></a>
      </div>
    </header>
  );
};
export default Navbar;
