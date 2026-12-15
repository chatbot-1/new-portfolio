import { useEffect, useLayoutEffect, useRef, useState } from "react";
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

const syncLifeStageTransition = (stack, position, lastIndex) => {
  if (!stack) return;
  const segment = Math.min(lastIndex, Math.floor(position));
  const progress = segment === lastIndex ? 0 : Math.min(1, Math.max(0, position - segment));
  const incomingAmount = 1 - progress;
  const glassAmount = Math.sin(Math.PI * progress);
  stack.style.setProperty("--incoming-clip", `${incomingAmount * 100}%`);
  stack.style.setProperty("--incoming-offset", `${18 * incomingAmount}px`);
  stack.style.setProperty("--outgoing-offset", `${progress * -8}px`);
  stack.style.setProperty("--outgoing-blur", `${glassAmount * 4}px`);
  stack.style.setProperty("--glass-opacity", String(glassAmount * 0.62));
};

const ActivityCard = ({ pursuit, index, isNext, activeIndex }) => {
  const inactiveNextCard = isNext && activeIndex !== index;

  return (
    <article
      className={`life-stage ${isNext ? "life-stage-next" : "life-stage-current"}${isNext && activeIndex === index ? " is-announced" : ""}`}
      aria-hidden={inactiveNextCard || undefined}
      aria-labelledby={`life-title-${index}`}
    >
      <div className="life-stage-copy">
        <div className="life-stage-kicker"><span>FIELD NOTE {pursuit.number}</span><i /> OFF THE CLOCK</div>
        <h3 id={`life-title-${index}`}>{pursuit.title}<span>.</span></h3>
        <p>{pursuit.note}</p>
        <div className="life-stage-index"><span>{pursuit.mark}</span><span>PERSONAL ARCHIVE · 4 FRAMES</span></div>
      </div>
      <div className="life-stage-gallery">
        <PursuitCarousel key={pursuit.title} pursuit={pursuit} interactive={!isNext} />
      </div>
    </article>
  );
};

const OutsideWork = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [segmentIndex, setSegmentIndex] = useState(0);
  const [hasEntered, setHasEntered] = useState(false);
  const pinRef = useRef(null);
  const stageStackRef = useRef(null);
  const stepRefs = useRef([]);
  const segmentIndexRef = useRef(0);
  const activeIndexRef = useRef(0);
  const visualPositionRef = useRef(0);

  useLayoutEffect(() => {
    syncLifeStageTransition(stageStackRef.current, visualPositionRef.current, pursuits.length - 1);
  }, [segmentIndex]);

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
    let animationFrame = 0;

    const updateActiveActivity = () => {
      animationFrame = 0;
      const readingLine = window.innerHeight * 0.92;
      const lastIndex = pursuits.length - 1;
      const markers = stepRefs.current.filter(Boolean);
      const currentIndex = markers.findIndex((step) => {
        if (!step) return false;
        const bounds = step.getBoundingClientRect();
        return bounds.top <= readingLine && bounds.bottom > readingLine;
      });
      let targetPosition = 0;

      if (currentIndex >= 0) {
        const bounds = markers[currentIndex].getBoundingClientRect();
        const withinStep = Math.min(1, Math.max(0, (readingLine - bounds.top) / bounds.height));
        targetPosition = currentIndex === lastIndex ? lastIndex : currentIndex + withinStep;
      } else if (markers.length) {
        const firstBounds = markers[0].getBoundingClientRect();
        const lastBounds = markers[markers.length - 1].getBoundingClientRect();
        targetPosition = readingLine < firstBounds.top ? 0 : lastIndex;
        if (readingLine >= lastBounds.bottom) targetPosition = lastIndex;
      }

      targetPosition = Math.min(lastIndex, Math.max(0, targetPosition));
      const difference = targetPosition - visualPositionRef.current;
      const position = Math.abs(difference) < 0.001
        ? targetPosition
        : visualPositionRef.current + Math.sign(difference) * Math.min(Math.abs(difference) * 0.3, 0.1);
      visualPositionRef.current = position;
      const nextSegment = Math.min(lastIndex, Math.floor(position));
      const nextActive = Math.min(lastIndex, Math.round(position));

      if (segmentIndexRef.current === nextSegment) {
        syncLifeStageTransition(stageStackRef.current, position, lastIndex);
      }

      if (segmentIndexRef.current !== nextSegment) {
        segmentIndexRef.current = nextSegment;
        setSegmentIndex(nextSegment);
      }
      if (activeIndexRef.current !== nextActive) {
        activeIndexRef.current = nextActive;
        setActiveIndex(nextActive);
      }

      if (Math.abs(targetPosition - position) > 0.001) {
        animationFrame = window.requestAnimationFrame(updateActiveActivity);
      }
    };

    const scheduleUpdate = () => {
      if (!animationFrame) animationFrame = window.requestAnimationFrame(updateActiveActivity);
    };

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    scheduleUpdate();

    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      window.cancelAnimationFrame(animationFrame);
    };
  }, []);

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

        <div ref={stageStackRef} className="life-stage-stack">
          {[segmentIndex, segmentIndex + 1]
            .filter((activityIndex) => activityIndex < pursuits.length)
            .map((activityIndex) => (
              <ActivityCard
                key={activityIndex}
                pursuit={pursuits[activityIndex]}
                index={activityIndex}
                isNext={activityIndex !== segmentIndex}
                activeIndex={activeIndex}
              />
            ))}
        </div>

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
