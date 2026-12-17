import { useEffect, useRef, useState } from "react";
import { FiArrowUpRight } from "react-icons/fi";
import { navLinks, profile } from "../data/portfolio";

const Nav = () => {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("");
  const menuRef = useRef(null);
  const toggleRef = useRef(null);
  const navRef = useRef(null);

  // Match the bar to what's under it: sections mark themselves with
  // data-nav="dark" | "light" | "blend" (blend inverts over flat colour).
  useEffect(() => {
    const nav = navRef.current;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = nav.offsetHeight / 2;
      let mode = "blend";
      for (const el of document.querySelectorAll("[data-nav]")) {
        const bounds = el.getBoundingClientRect();
        if (bounds.top <= y && bounds.bottom > y) {
          mode = el.dataset.nav;
          break;
        }
      }
      if (nav.dataset.mode !== mode) nav.dataset.mode = mode;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  // Highlight the section that crosses the upper third of the viewport.
  useEffect(() => {
    const sections = navLinks.map(({ id }) => document.getElementById(id)).filter(Boolean);
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.isIntersecting && setActive(entry.target.id)),
      { rootMargin: "-30% 0px -69% 0px" },
    );
    sections.forEach((section) => observer.observe(section));
    const top = document.getElementById("top");
    const topObserver = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setActive(""),
      { rootMargin: "-30% 0px -69% 0px" },
    );
    if (top) topObserver.observe(top);
    return () => {
      observer.disconnect();
      topObserver.disconnect();
    };
  }, []);

  // Full-screen menu: lock scroll, trap focus, close on Escape.
  useEffect(() => {
    if (!open) return undefined;
    const menu = menuRef.current;
    const toggle = toggleRef.current;
    const focusables = () => [toggle, ...menu.querySelectorAll("a")];
    document.documentElement.classList.add("menu-open");
    menu.querySelector("a")?.focus();

    const onKey = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.focus();
      }
      if (event.key === "Tab") {
        const items = focusables();
        const index = items.indexOf(document.activeElement);
        const next = event.shiftKey ? (index <= 0 ? items.length - 1 : index - 1) : (index + 1) % items.length;
        event.preventDefault();
        items[next].focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.classList.remove("menu-open");
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <>
      <header ref={navRef} className="nav" data-mode="blend">
        <a className="nav-brand" href="#top" onClick={close}>{profile.name}</a>
        <nav className="nav-links" aria-label="Sections">
          {navLinks.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              className={active === link.id ? "is-active" : undefined}
              aria-current={active === link.id ? "location" : undefined}
            >
              {link.label}
            </a>
          ))}
        </nav>
        <a className="nav-resume" href={profile.resumeUrl} target="_blank" rel="noreferrer">
          Résumé <FiArrowUpRight aria-hidden="true" />
        </a>
        <button
          ref={toggleRef}
          type="button"
          className="nav-toggle"
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Close" : "Menu"}
        </button>
      </header>

      <div id="site-menu" ref={menuRef} className={`menu ${open ? "is-open" : ""}`} aria-hidden={!open} inert={open ? undefined : ""}>
        <nav aria-label="Sections">
          {navLinks.map((link, index) => (
            <a key={link.id} href={`#${link.id}`} onClick={close} style={{ "--i": index }}>
              {link.label}
            </a>
          ))}
          <a href={profile.resumeUrl} target="_blank" rel="noreferrer" onClick={close} style={{ "--i": navLinks.length }}>
            Résumé <FiArrowUpRight aria-hidden="true" />
          </a>
        </nav>
        <p className="menu-foot">{profile.email}</p>
      </div>
    </>
  );
};

export default Nav;
