import { useEffect, useRef, useState } from "react";
import { setFont, clamp } from "../../lib/canvas";
import { prefersReducedMotion } from "../../lib/hooks";
import { runCanvas } from "./runCanvas";

// The tempo of Taara's Sangeet preset.
const BPM = 128;
const BEAT_MS = 60000 / BPM;
const CUE_MS = BEAT_MS * 8;
const FADE_MS = 400;
// With clock sync off, each phone runs up to this far ahead or behind.
const DRIFT_MS = 250;
const TARGET_PHONES = 1000;
const LEVELS = 16;

const SHOW = [
  { key: "wave", name: "Wave", hint: "Sweeps from left to right" },
  { key: "ripple", name: "Ripple", hint: "Rings spread from the middle" },
  { key: "heart", name: "Heart", hint: "A heart drawn by the crowd" },
  { key: "twinkle", name: "Twinkle", hint: "Phones light up at random" },
  { key: "star", name: "Star", hint: "A star drawn by the crowd" },
  { key: "swap", name: "Swap", hint: "Two halves trade colours" },
];

// ── Taara's effects, ported from packages/core/src/effects.ts ──
// Each returns how lit a phone is (0 to 1) from the show time and where it stands.
const TAU = Math.PI * 2;
const MIN_FLASH_MS = 350;
const safePeriod = (ms) => {
  let p = ms;
  while (p < MIN_FLASH_MS) p *= 2;
  return p;
};
const fract = (v) => v - Math.floor(v);
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const spotSeed = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);

const inHeart = (x, y, k) => {
  const px = ((x - 0.5) * 2.7) / k;
  const py = ((0.46 - y) * 2.7) / k;
  const q = px * px + py * py - 1;
  return smooth(0.06, -0.06, q * q * q - px * px * py * py * py);
};

const STAR_SEG = TAU / 5;
const STAR_R = 0.48;
const STAR_EX = 0.2 * Math.cos(STAR_SEG / 2) - STAR_R;
const STAR_EY = 0.2 * Math.sin(STAR_SEG / 2);
const inStar = (x, y, k) => {
  const px = x - 0.5;
  const py = 0.5 - y;
  const r = Math.hypot(px, py) / k;
  let a = Math.atan2(px, py);
  a = Math.abs(a - STAR_SEG * Math.round(a / STAR_SEG));
  const cross = STAR_EX * (r * Math.sin(a)) - STAR_EY * (r * Math.cos(a) - STAR_R);
  return smooth(-0.004, 0.004, cross);
};

const mixAt = (effect, ms, x, y) => {
  const beat = BEAT_MS;
  switch (effect) {
    case "wave": {
      const d = fract(ms / safePeriod(beat * 4) - x * 0.9);
      return smooth(0, 0.05, d) * (1 - smooth(0.12, 0.5, d));
    }
    case "ripple": {
      const r = Math.hypot(x - 0.5, y - 0.5) * 1.3;
      const d = fract(ms / safePeriod(beat * 2) - r * 1.4);
      return smooth(0, 0.07, d) * (1 - smooth(0.15, 0.55, d));
    }
    case "twinkle": {
      const p = ms / safePeriod(beat);
      const lit = fract(Math.sin((Math.floor(p) + spotSeed(x, y) * 91) * 78.233) * 43758.5453) > 0.6;
      return lit ? (1 - fract(p)) ** 1.6 : 0;
    }
    case "swap": {
      const p = ms / safePeriod(beat * 4);
      return smooth(0.35, 0.65, 0.5 + 0.5 * Math.sin(p * TAU + (x < 0.5 ? 0 : Math.PI)));
    }
    case "heart":
    case "star": {
      const k = 0.88 + 0.14 * (1 - fract(ms / safePeriod(beat * 2))) ** 2;
      return effect === "heart" ? inHeart(x, y, k) : inStar(x, y, k);
    }
    default:
      return 0;
  }
};

/** How lit one phone is at show time `t`, fading from one effect into the next. */
const litAt = (t, x, y) => {
  const time = Math.max(0, t);
  const index = Math.floor(time / CUE_MS);
  const local = time - index * CUE_MS;
  const now = mixAt(SHOW[index % SHOW.length].key, local, x, y);
  if (index === 0 || local >= FADE_MS) return now;
  const before = mixAt(SHOW[(index - 1) % SHOW.length].key, local + CUE_MS, x, y);
  return before + (now - before) * (local / FADE_MS);
};

/** A stable 0–1 value for each grid cell. Integer mixing, so no streaks line up across the grid. */
const hash = (a, b, salt) => {
  let h = Math.imul(a + 1, 0x27d4eb2d) ^ Math.imul(b + 1, 0x165667b1) ^ Math.imul(salt, 0x9e3779b9);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Lays out the crowd: about a thousand phones in loose rows below the stage. */
const layout = (W, H) => {
  const pad = Math.max(14, W * 0.03);
  const top = 62;
  const areaW = W - pad * 2;
  const areaH = H - top - pad;
  const gap = Math.max(9, Math.sqrt((areaW * areaH) / TARGET_PHONES));
  const cols = Math.max(2, Math.floor(areaW / gap));
  const rows = Math.max(2, Math.floor(areaH / gap));
  const left = pad + (areaW - (cols - 1) * gap) / 2;
  const first = top + (areaH - (rows - 1) * gap) / 2;
  // The crowd's height is one unit, so a heart stays a heart on a wide screen.
  const unit = (rows - 1) * gap;
  const middle = left + ((cols - 1) * gap) / 2;
  const phones = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (hash(c, r, 1) < 0.03) continue;
      const x = left + c * gap + (hash(c, r, 2) - 0.5) * gap * 0.4;
      const y = first + r * gap + (hash(c, r, 3) - 0.5) * gap * 0.4;
      phones.push({
        x,
        y,
        sx: 0.5 + (x - middle) / unit,
        sy: (y - first) / unit,
        drift: (hash(c, r, 4) * 2 - 1) * DRIFT_MS,
      });
    }
  }
  return { pad, gap, phones, w: Math.max(2, gap * 0.36), h: Math.max(3, gap * 0.6) };
};

const glowSprite = () => {
  const sprite = document.createElement("canvas");
  sprite.width = 64;
  sprite.height = 64;
  const ctx = sprite.getContext("2d");
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return sprite;
};

const grey = (level) => {
  const v = Math.round(36 + ((255 - 36) * level) / (LEVELS - 1));
  return `rgb(${v},${v},${v})`;
};

const CrowdDemo = ({ compact = false }) => {
  const canvasRef = useRef(null);
  const phonesRef = useRef(null);
  const effectRef = useRef(null);
  const engineRef = useRef(null);
  const [synced, setSynced] = useState(true);
  const [summary, setSummary] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current;
    const reduced = prefersReducedMotion();
    const sprite = glowSprite();
    const buckets = Array.from({ length: LEVELS }, () => []);
    const s = { synced: true, start: performance.now(), shownCue: -1, shownCount: -1 };
    let crowd = null;
    let size = "";

    // With reduced motion the show holds still on the ripple.
    // A frame's timestamp can come a moment before `start`, so never go below zero.
    const showTime = (now) => (reduced ? CUE_MS + 600 : Math.max(0, now - s.start));

    const draw = (ctx, W, H, now) => {
      if (`${W}x${H}` !== size) {
        crowd = layout(W, H);
        size = `${W}x${H}`;
      }
      const t = showTime(now);
      const cue = Math.floor(t / CUE_MS) % SHOW.length;
      const { name, hint } = SHOW[cue];
      if (cue !== s.shownCue) {
        effectRef.current.textContent = name;
        s.shownCue = cue;
      }
      if (crowd.phones.length !== s.shownCount) {
        phonesRef.current.textContent = crowd.phones.length.toLocaleString("en-US");
        s.shownCount = crowd.phones.length;
      }

      ctx.clearRect(0, 0, W, H);
      const { pad } = crowd;

      // Labels
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      setFont(ctx, 13, 600);
      ctx.fillStyle = "#fff";
      ctx.fillText(name, pad, 14);
      const nameW = ctx.measureText(name).width;
      setFont(ctx, 12, 500);
      ctx.fillStyle = "#8c8c8c";
      const tempo = `${BPM} bpm`;
      const tempoW = ctx.measureText(tempo).width;
      if (pad + nameW + 10 + ctx.measureText(hint).width < W - pad - tempoW - 16) {
        ctx.fillText(hint, pad + nameW + 10, 15);
      }
      ctx.textAlign = "right";
      ctx.fillText(tempo, W - pad, 15);

      // The stage: a bright line, as in the app's map of the venue.
      const stageY = 44;
      const label = "Stage";
      const labelW = ctx.measureText(label).width + 16;
      ctx.fillStyle = "#d9d9d9";
      ctx.fillRect(W * 0.3, stageY, W * 0.2 - labelW / 2, 2);
      ctx.fillRect(W * 0.5 + labelW / 2, stageY, W * 0.2 - labelW / 2, 2);
      ctx.textAlign = "center";
      ctx.fillStyle = "#8c8c8c";
      ctx.fillText(label, W / 2, stageY - 6);

      // Phones, grouped by brightness so each shade is one fill.
      buckets.forEach((bucket) => { bucket.length = 0; });
      for (const phone of crowd.phones) {
        const lit = litAt(s.synced ? t : t + phone.drift, phone.sx, phone.sy);
        buckets[Math.round(clamp(lit, 0, 1) * (LEVELS - 1))].push(phone);
      }
      const glow = crowd.gap * 1.3;
      for (let level = 4; level < LEVELS; level += 1) {
        ctx.globalAlpha = (level / (LEVELS - 1)) * 0.2;
        for (const phone of buckets[level]) {
          ctx.drawImage(sprite, phone.x - glow, phone.y - glow, glow * 2, glow * 2);
        }
      }
      ctx.globalAlpha = 1;
      const { w, h } = crowd;
      for (let level = 0; level < LEVELS; level += 1) {
        if (!buckets[level].length) continue;
        ctx.fillStyle = grey(level);
        ctx.beginPath();
        for (const phone of buckets[level]) ctx.rect(phone.x - w / 2, phone.y - h / 2, w, h);
        ctx.fill();
      }
    };

    const runner = runCanvas(canvas, { draw, isAnimating: () => !reduced });
    engineRef.current = {
      setSynced(next) {
        s.synced = next;
        runner.kick();
      },
    };

    return () => runner.destroy();
  }, []);

  const toggle = () => {
    const next = !synced;
    setSynced(next);
    engineRef.current?.setSynced(next);
    setSummary(next
      ? "Clock sync on: every phone changes at the same moment."
      : "Clock sync off: each phone is up to 250 milliseconds early or late, and the shapes break apart.");
  };

  return (
    <figure className={`demo${compact ? " is-compact" : ""}`}>
      <div className="demo-screen">
        <canvas
          ref={canvasRef}
          className="demo-canvas demo-canvas-crowd"
          role="img"
          aria-label="Animation: about a thousand phones in a crowd, drawn as dots below a stage, light up together in a wave, ripples, a heart, a twinkle, a star and a swap."
        />
      </div>
      <figcaption className="demo-panel">
        <div className="demo-readouts">
          <p><span>Phones</span><strong ref={phonesRef}>–</strong></p>
          <p><span>Effect</span><strong ref={effectRef}>–</strong></p>
        </div>
        <p className="demo-status">
          {synced ? "Every phone keeps the same clock" : `Each phone is up to ${DRIFT_MS} ms off`}
        </p>
        <button type="button" className="button button-small" onClick={toggle}>
          {synced ? "Turn off clock sync" : "Turn on clock sync"}
        </button>
        <p className="visually-hidden" aria-live="polite">{summary}</p>
      </figcaption>
      <p className="demo-note">
        Every dot is one phone, and the patterns come from Taara&rsquo;s own effect code. No phone is told
        when to change: each one works out its colour from the show&rsquo;s clock and where its guest is
        standing. Turn off clock sync to see what happens when each phone&rsquo;s clock is up to {DRIFT_MS} ms
        out.
      </p>
    </figure>
  );
};

export default CrowdDemo;
