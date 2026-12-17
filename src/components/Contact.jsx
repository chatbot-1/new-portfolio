import { useEffect, useRef, useState } from "react";
import { FiArrowUpRight } from "react-icons/fi";
import { profile, socials } from "../data/portfolio";
import { clamp } from "../lib/canvas";
import { prefersReducedMotion, useFitText } from "../lib/hooks";
import { createDusk } from "./contact/dusk";
import { createDustText } from "./contact/dustText";
import { createSignals } from "./contact/signals";
import { createStarfield } from "./contact/starfield";

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: profile.timeZone,
});

/** A time zone's offset from UTC in minutes, or null if the browser can't say. */
const offsetOf = (timeZone, date) => {
  try {
    const name = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "shortOffset" })
      .formatToParts(date)
      .find((part) => part.type === "timeZoneName")?.value;
    if (name === "GMT") return 0;
    const match = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(name || "");
    if (!match) return null;
    return (match[1] === "-" ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3] || 0));
  } catch {
    return null;
  }
};

/** "5 h 30 min ahead of you", from India's offset and the visitor's. */
const gapFrom = (date) => {
  const here = offsetOf(profile.timeZone, date);
  const there = offsetOf(undefined, date);
  if (here === null || there === null) return null;
  const minutes = here - there;
  if (minutes === 0) return "the same time as where you are";
  const h = Math.floor(Math.abs(minutes) / 60);
  const m = Math.abs(minutes) % 60;
  const span = [h ? `${h} h` : "", m ? `${m} min` : ""].filter(Boolean).join(" ");
  return `${span} ${minutes > 0 ? "ahead of" : "behind"} you`;
};

const LocalTime = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  const gap = gapFrom(now);
  return (
    <p className="contact-clock">
      <time dateTime={now.toISOString()}>{timeFormat.format(now)}</time>
      <span>in India right now</span>
      {gap && <span className="contact-clock-gap">{gap}</span>}
    </p>
  );
};

/**
 * The end of the day. Off the clock opened with a sunrise; here the daylight
 * dims to night as you scroll, the stars come out, and a constellation draws
 * itself between them. Decorative: the real heading lives in the section below.
 */
const Dusk = () => {
  const runwayRef = useRef(null);
  const stageRef = useRef(null);
  const skyRef = useRef(null);

  useEffect(() => {
    const runway = runwayRef.current;
    const stage = stageRef.current;
    if (prefersReducedMotion()) {
      runway.classList.add("is-static");
      return undefined;
    }
    const dusk = createDusk(skyRef.current);
    if (!dusk) return undefined;
    let frame = 0;
    let visible = false;
    let progress = 0;

    const measure = () => {
      const box = runway.getBoundingClientRect();
      progress = clamp(-box.top / Math.max(1, box.height - stage.clientHeight), 0, 1);
      const v = dusk.sky(progress);
      stage.style.backgroundColor = `rgb(${v}, ${v}, ${v})`;
    };
    const tick = (now) => {
      measure();
      dusk.draw(progress, now / 1000);
      frame = visible ? requestAnimationFrame(tick) : 0;
    };
    const resize = () => {
      dusk.resize(stage.clientWidth, stage.clientHeight);
      measure();
      dusk.draw(progress, performance.now() / 1000);
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(stage);
    // The stars twinkle only while the stage is on screen.
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !frame) frame = requestAnimationFrame(tick);
    });
    visibility.observe(runway);
    return () => {
      visible = false;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibility.disconnect();
    };
  }, []);

  return (
    <div ref={runwayRef} className="dusk" data-nav="blend" aria-hidden="true">
      <div ref={stageRef} className="dusk-stage">
        <canvas ref={skyRef} className="dusk-sky" />
      </div>
    </div>
  );
};

const Contact = () => {
  const emailRef = useRef(null);
  const emailWrapRef = useRef(null);
  const dustCanvasRef = useRef(null);
  const dustRef = useRef(null);
  const nightRef = useRef(null);
  const skyRef = useRef(null);
  const starsRef = useRef(null);
  const linksRef = useRef(null);
  const signalCanvasRef = useRef(null);
  const signalsRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const [user, domain] = profile.email.split("@");

  useFitText(emailRef);

  useEffect(() => {
    if (!copied) return undefined;
    const id = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(id);
  }, [copied]);

  // The email, redrawn in dust that parts around the cursor.
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const wrap = emailWrapRef.current;
    const dust = createDustText(dustCanvasRef.current, emailRef.current);
    if (!dust) return undefined;
    dustRef.current = dust;
    let frame = 0;
    const resize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => dust.resize());
    };
    const onMove = (event) => {
      if (event.pointerType === "touch") return;
      const box = dustCanvasRef.current.getBoundingClientRect();
      dust.pointer(event.clientX - box.left, event.clientY - box.top);
    };
    const onLeave = () => dust.leave();

    wrap.classList.add("is-dust");
    document.fonts.ready.then(resize);
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(emailRef.current);
    wrap.addEventListener("pointermove", onMove);
    wrap.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      wrap.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointerleave", onLeave);
      wrap.classList.remove("is-dust");
      dust.destroy();
      dustRef.current = null;
    };
  }, []);

  // The night sky and the link signals, running only while they're on screen.
  useEffect(() => {
    const night = nightRef.current;
    const reduced = prefersReducedMotion();
    const stars = createStarfield(skyRef.current, { reduced });
    const signals = reduced ? null : createSignals(signalCanvasRef.current, linksRef.current);
    if (!stars) return undefined;
    starsRef.current = stars;
    signalsRef.current = signals;
    let visible = false;
    const sync = () => {
      const on = visible && !document.hidden;
      if (on) stars.start();
      else stars.stop();
      if (on) signals?.start();
      else signals?.stop();
    };
    const resize = () => {
      stars.resize(night.clientWidth, night.clientHeight);
      signals?.resize();
    };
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
      signals?.stop();
      starsRef.current = null;
      signalsRef.current = null;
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
      // And the address itself lifts off into the sky and settles back.
      dustRef.current?.transmit();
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
      <Dusk />
      <section ref={nightRef} id="contact" className="contact" aria-labelledby="contact-title" data-nav="dark">
        <canvas ref={skyRef} className="contact-sky" aria-hidden="true" />
        <div className="wrap contact-body">
          <div className="layout">
            <h2 id="contact-title" className="section-label">Contact</h2>
            <p className="layout-main section-lede">
              Have a project, a tricky problem, or just want to compare notes? I’d be glad to hear from you.
            </p>
          </div>

          <div ref={emailWrapRef} className="contact-email-wrap">
            <canvas ref={dustCanvasRef} className="contact-email-dust" aria-hidden="true" />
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
              <LocalTime />
              <p className="status"><span className="status-mark" aria-hidden="true" />{profile.availability}</p>
            </div>

            <div className="layout-main contact-links-wrap">
              <ul ref={linksRef} className="contact-links">
                {links.map((link, i) => (
                  <li key={link.name}>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                      onPointerEnter={() => signalsRef.current?.focus(i)}
                      onPointerLeave={() => signalsRef.current?.focus(-1)}
                      onFocus={() => signalsRef.current?.focus(i)}
                      onBlur={() => signalsRef.current?.focus(-1)}
                    >
                      <span className="contact-link-name">{link.name}</span>
                      <span className="contact-link-wave" aria-hidden="true" />
                      <span className="contact-link-detail">{link.detail}</span>
                      <FiArrowUpRight aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
              <canvas ref={signalCanvasRef} className="contact-signals" aria-hidden="true" />
            </div>
          </div>
        </div>
      </section>
    </>
  );
};

export default Contact;
