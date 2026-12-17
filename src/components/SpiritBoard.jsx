import { useEffect, useRef, useState } from "react";
import { spiritBoard } from "../data/portfolio";
import { clamp } from "../lib/canvas";
import { prefersReducedMotion } from "../lib/hooks";

const REST = { x: 320, y: 262 };
const DWELL_S = 0.16;

/** Letters along an arc, each turned to face out from the centre. */
const arc = (chars, { cx, cy, r, from, to, size }) =>
  [...chars].map((char, i) => {
    const deg = from + ((to - from) * i) / (chars.length - 1);
    const rad = (deg * Math.PI) / 180;
    return { key: char, label: char, x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad), rotate: deg + 90, size };
  });

const GLYPHS = [
  ...arc("ABCDEFGHIJKLM", { cx: 320, cy: 400, r: 262, from: 198, to: 342, size: 34 }),
  ...arc("NOPQRSTUVWXYZ", { cx: 320, cy: 400, r: 192, from: 203, to: 337, size: 30 }),
  ...[..."1234567890"].map((char, i) => ({ key: char, label: char, x: 190 + i * 29, y: 352, rotate: 0, size: 22 })),
  { key: "YES", label: "YES", x: 130, y: 62, rotate: 0, size: 22 },
  { key: "NO", label: "NO", x: 510, y: 62, rotate: 0, size: 22 },
  { key: "GOODBYE", label: "GOOD BYE", x: 320, y: 398, rotate: 0, size: 18 },
];
const GLYPH = Object.fromEntries(GLYPHS.map((g) => [g.key, g]));

/** "YES" is one stop on the board; anything else is spelled letter by letter. */
const stops = (spell) => (spell.length > 1 && GLYPH[spell] ? [spell] : [...spell].filter((c) => GLYPH[c]));

const PLANCHETTE = "M0 -58C16 -58 50 -22 50 10C50 36 28 52 0 52C-28 52 -50 36 -50 10C-50 -22 -16 -58 0 -58Z";
const WINDOW = "M20 0A20 20 0 1 0 -20 0A20 20 0 1 0 20 0Z";
const PLANCHETTE_INNER = "M0 -49C13 -49 42 -18 42 9C42 30 24 44 0 44C-24 44 -42 30 -42 9C-42 -18 -13 -49 0 -49Z";

const Sun = ({ x, y }) => (
  <g className="board-ornament" transform={`translate(${x} ${y})`}>
    <circle r="8" />
    {Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return <line key={i} x1={Math.cos(a) * 12} y1={Math.sin(a) * 12} x2={Math.cos(a) * 17} y2={Math.sin(a) * 17} />;
    })}
  </g>
);

const Moon = ({ x, y }) => (
  <path
    className="board-ornament"
    d={`M${x + 3} ${y - 13}A13 13 0 1 0 ${x + 3} ${y + 13}A10 10 0 1 1 ${x + 3} ${y - 13}Z`}
  />
);

const SpiritBoard = () => {
  const rootRef = useRef(null);
  const planchetteRef = useRef(null);
  const glyphRefs = useRef({});
  const askRef = useRef(() => {});
  const [letters, setLetters] = useState("");
  const [answer, setAnswer] = useState("");
  const [active, setActive] = useState(-1);

  useEffect(() => {
    const root = rootRef.current;
    const planchette = planchetteRef.current;
    const reduced = prefersReducedMotion();

    const pos = { ...REST };
    const vel = { x: 0, y: 0 };
    let angle = 0;
    let queue = [];
    let target = REST;
    let arrivedAt = -1;
    let holdUntil = 0;
    let onDone = null;
    let lit = null;
    let clock = 0;
    let last = 0;
    let frame = 0;
    let running = false;
    let greeted = false;

    const render = () => {
      planchette.setAttribute("transform", `translate(${pos.x.toFixed(2)} ${pos.y.toFixed(2)}) rotate(${angle.toFixed(2)})`);
      let nearest = null;
      let best = 22;
      for (const g of GLYPHS) {
        const d = Math.hypot(g.x - pos.x, g.y - pos.y);
        if (d < best) {
          best = d;
          nearest = g.key;
        }
      }
      if (nearest !== lit) {
        glyphRefs.current[lit]?.classList.remove("is-lit");
        glyphRefs.current[nearest]?.classList.add("is-lit");
        lit = nearest;
      }
    };

    const step = (dt) => {
      clock += dt;
      let goal = target;
      if (!queue.length && clock > holdUntil) {
        // Left alone, it never quite stops: something keeps nudging it.
        goal = {
          x: REST.x + Math.sin(clock * 0.5) * 18 + Math.sin(clock * 1.3) * 5,
          y: REST.y + Math.cos(clock * 0.4) * 10,
        };
      }
      const k = 220;
      const c = 24;
      vel.x += ((goal.x - pos.x) * k - vel.x * c) * dt;
      vel.y += ((goal.y - pos.y) * k - vel.y * c) * dt;
      pos.x += vel.x * dt;
      pos.y += vel.y * dt;
      angle += (clamp(vel.x * 0.035, -14, 14) - angle) * (1 - Math.exp(-dt * 8));

      if (!queue.length) return;
      const near = Math.hypot(target.x - pos.x, target.y - pos.y) < 6 && Math.hypot(vel.x, vel.y) < 140;
      if (arrivedAt < 0 && near) {
        arrivedAt = clock;
        const stop = queue[0];
        setLetters((text) => text + stop);
      }
      if (arrivedAt >= 0 && clock - arrivedAt > DWELL_S) {
        queue.shift();
        arrivedAt = -1;
        if (queue.length) {
          target = GLYPH[queue[0]];
        } else {
          holdUntil = clock + 1.4;
          const done = onDone;
          onDone = null;
          done?.();
        }
      }
    };

    const tick = (now) => {
      const dt = Math.min(1 / 30, (now - last) / 1000 || 0);
      last = now;
      step(dt);
      render();
      frame = requestAnimationFrame(tick);
    };

    const start = () => {
      if (running || reduced) return;
      running = true;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(frame);
    };

    const spell = (word, done) => {
      const list = stops(word);
      setLetters("");
      if (reduced || !list.length) {
        const end = GLYPH[list[list.length - 1]] || REST;
        Object.assign(pos, { x: end.x, y: end.y });
        render();
        setLetters(word);
        done?.();
        return;
      }
      queue = list;
      target = GLYPH[queue[0]];
      arrivedAt = -1;
      onDone = done;
    };

    askRef.current = (index) => {
      const { question, spell: word, answer: reply } = spiritBoard.questions[index];
      setActive(index);
      setAnswer("");
      spell(word, () => setAnswer(reply));
      return question;
    };

    render();
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        stop();
        return;
      }
      start();
      if (!greeted) {
        greeted = true;
        if (reduced) setAnswer(spiritBoard.prompt);
        else spell(spiritBoard.greeting, () => setAnswer(spiritBoard.prompt));
      }
    }, { threshold: 0.45 });
    observer.observe(root);

    return () => {
      stop();
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={rootRef} className="board">
      <svg
        className="board-svg"
        viewBox="0 0 640 424"
        role="img"
        aria-label="A spirit board. Choose a question below and the pointer spells out the answer."
      >
        <rect className="board-frame" x="6" y="6" width="628" height="412" rx="26" />
        <rect className="board-frame-inner" x="18" y="18" width="604" height="388" rx="18" />
        <Sun x={74} y={60} />
        <Moon x={562} y={60} />
        {GLYPHS.map((g) => (
          <text
            key={g.key}
            ref={(el) => { glyphRefs.current[g.key] = el; }}
            className="board-glyph"
            x={g.x}
            y={g.y}
            fontSize={g.size}
            textAnchor="middle"
            dominantBaseline="central"
            transform={g.rotate ? `rotate(${g.rotate.toFixed(2)} ${g.x.toFixed(2)} ${g.y.toFixed(2)})` : undefined}
          >
            {g.label}
          </text>
        ))}
        <g ref={planchetteRef} className="planchette" transform={`translate(${REST.x} ${REST.y})`}>
          <path className="planchette-body" fillRule="evenodd" d={PLANCHETTE + WINDOW} />
          <path className="planchette-line" d={PLANCHETTE_INNER} />
          <circle className="planchette-window" r="20" />
        </g>
      </svg>

      <div className="board-reading">
        <p className="board-letters" aria-hidden="true">{letters || " "}</p>
        <p className="board-answer" aria-live="polite">{answer || " "}</p>
      </div>

      <div className="board-questions" role="group" aria-label="Questions for the board">
        {spiritBoard.questions.map((q, i) => (
          <button
            key={q.question}
            type="button"
            className={`board-question${active === i ? " is-active" : ""}`}
            aria-pressed={active === i}
            onClick={() => askRef.current(i)}
          >
            {q.question}
          </button>
        ))}
      </div>
    </div>
  );
};

export default SpiritBoard;
