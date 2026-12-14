import { useEffect, useRef, useState } from "react";
import { FiArrowDownRight } from "react-icons/fi";
import { cloudinaryPhoto } from "../data/media";
import Reveal from "./Reveal";
import PursuitCarousel from "./PursuitCarousel";

const photoSet = (activity) => [1, 2, 3, 4].map((number) =>
  cloudinaryPhoto(`portfolio/adventure/${activity}-${String(number).padStart(2, "0")}`),
);

const pursuits = [
  {
    number: "01",
    short: "BIKE RIDES",
    title: "Bike rides",
    note: "The long way home is usually the better one.",
    mark: "MOTO",
    tone: "road",
    images: photoSet("bike"),
  },
  {
    number: "02",
    short: "DEFENCE SSB",
    title: "Defence SSBs",
    note: "A test of character, clarity, and showing up fully.",
    mark: "SERVICE",
    tone: "field",
    images: photoSet("ssb"),
  },
  {
    number: "03",
    short: "RUNNING",
    title: "Running",
    note: "Find a rhythm. Stay with it. See where it takes you.",
    mark: "PACE",
    tone: "track",
    images: photoSet("running"),
  },
  {
    number: "04",
    short: "HORSE RIDING",
    title: "Horse riding",
    note: "A different kind of focus, built on patience and trust.",
    mark: "RIDE",
    tone: "saddle",
    images: photoSet("horse"),
  },
];

const OutsideWork = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [displayIndex, setDisplayIndex] = useState(0);
  const [isChanging, setIsChanging] = useState(false);
  const [hasEntered, setHasEntered] = useState(false);
  const pinRef = useRef(null);
  const stepRefs = useRef([]);
  const displayIndexRef = useRef(0);
  const transitionRef = useRef({ timeout: 0, firstFrame: 0, secondFrame: 0 });

  useEffect(() => {
    const pin = pinRef.current;
    if (!pin) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setHasEntered(true);
        observer.unobserve(pin);
      }
    }, { threshold: 0.1 });

    observer.observe(pin);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) setActiveIndex(Number(entry.target.dataset.activityIndex));
      });
    }, { rootMargin: "-43% 0px -48% 0px", threshold: 0 });

    stepRefs.current.filter(Boolean).forEach((stepRef) => observer.observe(stepRef));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const transition = transitionRef.current;
    window.clearTimeout(transition.timeout);
    window.cancelAnimationFrame(transition.firstFrame);
    window.cancelAnimationFrame(transition.secondFrame);

    if (activeIndex === displayIndexRef.current) {
      setIsChanging(false);
      return undefined;
    }

    setIsChanging(true);
    const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 220;
    transition.timeout = window.setTimeout(() => {
      displayIndexRef.current = activeIndex;
      setDisplayIndex(activeIndex);
      transition.firstFrame = window.requestAnimationFrame(() => {
        transition.secondFrame = window.requestAnimationFrame(() => setIsChanging(false));
      });
    }, delay);

    return () => {
      window.clearTimeout(transition.timeout);
      window.cancelAnimationFrame(transition.firstFrame);
      window.cancelAnimationFrame(transition.secondFrame);
    };
  }, [activeIndex]);

  const pursuit = pursuits[displayIndex];

  return (
    <section id="life" className="life-section">
      <div className="container-x life-intro-wrap">
        <Reveal className="life-intro">
          <div className="life-overline"><span>05</span><i /> AFTER HOURS / FIELD NOTES</div>
          <div className="life-intro-main">
            <h2>A life with a little more <em>adventure.</em></h2>
            <div className="life-intro-aside">
              <p>Four ways I reset, take on a challenge, and keep moving when I step away from the screen.</p>
              <a href="#contact">Say hello <FiArrowDownRight /></a>
            </div>
          </div>
        </Reveal>
      </div>

      <div ref={pinRef} className={`life-pin container-x ${hasEntered ? "is-entered" : ""}`}>
        <div className="life-nav" role="group" aria-label="Activity progress">
          <ol className="life-tabs">
            {pursuits.map((item, index) => (
              <li key={item.title} className={activeIndex === index ? "is-current" : ""} aria-current={activeIndex === index ? "step" : undefined}>
                <span>{item.number}</span>{item.short}<i />
              </li>
            ))}
          </ol>
          <span className="life-count" aria-live="polite">{pursuits[activeIndex].number} <i>/</i> 04</span>
        </div>

        <article className={`life-stage ${isChanging ? "is-changing" : ""}`} aria-labelledby={`life-title-${displayIndex}`}>
          <div className="life-stage-copy">
            <div className="life-stage-kicker"><span>FIELD NOTE {pursuit.number}</span><i /> OFF THE CLOCK</div>
            <h3 id={`life-title-${displayIndex}`}>{pursuit.title}<span>.</span></h3>
            <p>{pursuit.note}</p>
            <div className="life-stage-index"><span>{pursuit.mark}</span><span>PERSONAL ARCHIVE · 4 FRAMES</span></div>
          </div>
          <div className="life-stage-gallery">
            <PursuitCarousel key={pursuit.title} pursuit={pursuit} />
          </div>
        </article>

        <div className="life-bottomline"><span>OUTSIDE THE BUILD · 2026</span><span>Scroll to move through the field notes ↓</span></div>
      </div>

      <div className="life-scroll-steps" aria-hidden="true">
        {pursuits.map((item, index) => (
          <div key={item.title} ref={(element) => { stepRefs.current[index] = element; }} data-activity-index={index} className="life-scroll-step" />
        ))}
      </div>
    </section>
  );
};

export default OutsideWork;
