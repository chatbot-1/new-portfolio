import { useEffect, useRef, useState } from "react";
import { FiArrowUpRight, FiMenu, FiX } from "react-icons/fi";
import { Link, NavLink, useLocation } from "react-router-dom";
import { navLinks, profile } from "../../data/portfolio";
import { LogoMark } from "../ui/bits";

const Nav = () => {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const toggleRef = useRef(null);
  const { pathname } = useLocation();

  // A new page closes the menu.
  useEffect(() => setOpen(false), [pathname]);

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

  return (
    <>
      <header className="nav">
        <div className="container nav-inner">
          <Link className="nav-brand" to="/" aria-label={`${profile.name}, home`}>
            <LogoMark size={30} />
          </Link>

          <nav className="nav-links" aria-label="Pages">
            {navLinks.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.to === "/"}>
                {link.label}
              </NavLink>
            ))}
          </nav>

          <a className="shine-button nav-resume" href={profile.resumeUrl} target="_blank" rel="noreferrer">
            Résumé <FiArrowUpRight aria-hidden="true" />
          </a>

          <button
            ref={toggleRef}
            type="button"
            className="nav-toggle"
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <FiX aria-hidden="true" /> : <FiMenu aria-hidden="true" />}
          </button>
        </div>
      </header>

      <div id="site-menu" ref={menuRef} className={`menu ${open ? "is-open" : ""}`} aria-hidden={!open} inert={open ? undefined : ""}>
        <nav aria-label="Pages">
          {navLinks.map((link, index) => (
            <NavLink key={link.to} to={link.to} end={link.to === "/"} style={{ "--i": index }}>
              {link.label}
            </NavLink>
          ))}
          <a href={profile.resumeUrl} target="_blank" rel="noreferrer" style={{ "--i": navLinks.length }}>
            Résumé <FiArrowUpRight aria-hidden="true" />
          </a>
        </nav>
        <p className="menu-foot">{profile.email}</p>
      </div>
    </>
  );
};

export default Nav;
