import { useEffect, useRef, useState } from "react";
import { FiArrowUpRight } from "react-icons/fi";
import { profile, socials } from "../data/portfolio";
import { clamp, easeInOutCubic, smoothstep } from "../lib/canvas";
import { prefersReducedMotion, useFitText } from "../lib/hooks";
import { createStarfield } from "./contact/starfield";

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: profile.timeZone,
});

const LocalTime = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  return <time dateTime={now.toISOString()}>{timeFormat.format(now)}</time>;
};

/**
 * The end of the day. The sunrise in Off the clock turned the page white; here
 * the hero's black hole comes back, opens in the middle of the daylight with
 * its bright ring, and swallows the page into night as you scroll.
 * Decorative: the real heading lives in the section below.
 */
const Nightfall = () => {
  const runwayRef = useRef(null);
  const stageRef = useRef(null);
  const holeRef = useRef(null);
  const ringRef = useRef(null);

  useEffect(() => {
    const runway = runwayRef.current;
    const stage = stageRef.current;
    if (prefersReducedMotion()) {
      runway.classList.add("is-static");
      return undefined;
    }
    let frame = 0;

    const update = () => {
      frame = 0;
      const W = stage.clientWidth;
      const H = stage.clientHeight;
      const box = runway.getBoundingClientRect();
      const p = clamp(-box.top / Math.max(1, box.height - H), 0, 1);
      const cover = Math.hypot(W / 2, H / 2) + 8;
      const grow = easeInOutCubic(smoothstep(0.04, 0.92, p));
      const r = Math.max(0, grow * cover);
      holeRef.current.style.clipPath = `circle(${r}px at 50% 50%)`;
      const ring = ringRef.current.style;
      ring.width = `${r * 2}px`;
      ring.height = `${r * 2}px`;
      ring.opacity = String(smoothstep(0, 0.03, grow) * (1 - smoothstep(0.8, 1, grow)));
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

  return (
    <div ref={runwayRef} className="nightfall" data-nav="blend" aria-hidden="true">
      <div ref={stageRef} className="nightfall-stage">
        <div ref={holeRef} className="nightfall-hole" />
        <span ref={ringRef} className="nightfall-ring" />
        <p className="nightfall-title">Say hello</p>
      </div>
    </div>
  );
};

const Contact = () => {
  const emailRef = useRef(null);
  const nightRef = useRef(null);
  const skyRef = useRef(null);
  const starsRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const [user, domain] = profile.email.split("@");

  useFitText(emailRef);

  useEffect(() => {
    if (!copied) return undefined;
    const id = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(id);
  }, [copied]);

  // The night sky, running only while it's on screen.
  useEffect(() => {
    const night = nightRef.current;
    const stars = createStarfield(skyRef.current, { reduced: prefersReducedMotion() });
    if (!stars) return undefined;
    starsRef.current = stars;
    let visible = false;
    const sync = () => (visible && !document.hidden ? stars.start() : stars.stop());
    const resize = () => stars.resize(night.clientWidth, night.clientHeight);
    const local = (event) => {
      const box = night.getBoundingClientRect();
      return [event.clientX - box.left, event.clientY - box.top];
    };
    const onMove = (event) => {
      if (event.pointerType !== "touch") stars.pointer(...local(event));
    };
    const onLeave = () => stars.leave();

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(night);
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    visibility.observe(night);
    document.addEventListener("visibilitychange", sync);
    night.addEventListener("pointermove", onMove);
    night.addEventListener("pointerleave", onLeave);
    return () => {
      resizeObserver.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", sync);
      night.removeEventListener("pointermove", onMove);
      night.removeEventListener("pointerleave", onLeave);
      stars.destroy();
      starsRef.current = null;
    };
  }, []);

  const copyEmail = async (event) => {
    const button = event.currentTarget;
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      // A ripple goes out through the stars from the button.
      const box = button.getBoundingClientRect();
      const sky = nightRef.current.getBoundingClientRect();
      starsRef.current?.pulse(box.left + box.width / 2 - sky.left, box.top + box.height / 2 - sky.top);
    } catch {
      window.location.href = `mailto:${profile.email}`;
    }
  };

  const links = [
    ...socials.map((social) => ({ name: social.name, detail: `@${social.handle}`, url: social.url })),
    { name: "Résumé", detail: "Google Drive", url: profile.resumeUrl },
  ];

  return (
    <>
      <Nightfall />
      <section ref={nightRef} id="contact" className="contact" aria-labelledby="contact-title" data-nav="dark">
        <canvas ref={skyRef} className="contact-sky" aria-hidden="true" />
        <div className="wrap contact-body">
          <div className="layout">
            <h2 id="contact-title" className="section-label">Contact</h2>
            <p className="layout-main section-lede">
              Have a project, a tricky problem, or just want to compare notes? I’d be glad to hear from you.
            </p>
          </div>

          <div className="contact-email-wrap">
            <a ref={emailRef} className="contact-email" href={`mailto:${profile.email}`}>
              <span className="contact-email-line">{user}</span>
              <span className="contact-email-line">@{domain}</span>
            </a>
          </div>

          <div className="layout contact-foot">
            <div className="contact-side">
              <div className="contact-actions">
                <a className="button" href={`mailto:${profile.email}`}>Write an email</a>
                <button type="button" className="button button-ghost" onClick={copyEmail}>
                  {copied ? "Copied" : "Copy email"}
                </button>
                <span className="visually-hidden" aria-live="polite">{copied ? "Email address copied" : ""}</span>
              </div>
              <p className="contact-clock">
                <LocalTime />
                <span>in India right now</span>
              </p>
              <p className="status"><span className="status-mark" aria-hidden="true" />{profile.availability}</p>
            </div>

            <ul className="layout-main contact-links">
              {links.map((link) => (
                <li key={link.name}>
                  <a href={link.url} target="_blank" rel="noreferrer">
                    <span className="contact-link-name">{link.name}</span>
                    <span className="contact-link-detail">{link.detail}</span>
                    <FiArrowUpRight aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
};

export default Contact;
