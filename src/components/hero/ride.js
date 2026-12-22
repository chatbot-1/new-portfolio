/**
 * The hero's night ride: a rider cruising a naked streetfighter down a
 * country road under a low moon, seen side on. The camera rides along, so
 * the bike holds still on the page while the world drifts past in layers,
 * each slower the further back it is: the road, a fence on the far verge,
 * the odd street lamp, bushes and trees across the fields, a tree line on
 * the horizon and mountains behind it. Nothing loops: every tree and post is
 * placed by a hash of where it stands, so the road runs on without a seam.
 *
 * The bike and its rider are points of light sampled from photos (see
 * ride-bike.js). Its headlight throws a cone of light down onto the road
 * ahead, each lamp it passes lights the points nearest it, the wheels turn
 * and the suspension takes the seams in the road.
 *
 * - Hover the bike and the points stir around the cursor.
 * - Click and the rider opens the throttle for a second: the road rushes
 *   by, the bike pulls ahead with its nose up a touch, streaks and dust
 *   come off it, and it eases back to cruising.
 *
 * Canvas 2D, in CSS px. Screen y runs down; the bike's own space (mm) runs
 * up, and a flipped transform draws it.
 */
import { clamp } from "../../lib/canvas";
import { BIKE, createBikePoints, loadBike } from "./ride-bike";

export const RIDE = {
  label: "Ride",
  hint: "Hover the bike to stir it. Click to open the throttle.",
  aria:
    "A rider in black leathers and a full-face helmet on a Triumph Street Triple RS, drawn in thousands of points of light, cruising a country road at night, seen side on under a low moon. The wheels turn, dust streams off the bike and its rider, and trees, fence posts and street lamps drift past behind; the headlight lights the road ahead.",
};

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const SPEED = 5800; // mm a second: cruising, not racing
const BOOST = 1; // how much faster, on top of cruising, with the throttle open
const SURGE = 320; // mm the bike pulls ahead of the camera, which catches up
const CAM_H = 1100; // the camera's height, mm: where the horizon sits

// ── The bike's reach, mm in its own space: x forward, y up, the road at 0 ──
const NOSE = BIKE.nose;
const TAIL = BIKE.tail;
const TALL = BIKE.top + 40; // with its rider

// ── Small helpers ──────────────────────────────────────────────────────────
const hash = (n) => {
  const x = Math.sin(n * 91.345 + 47.853) * 43758.5453;
  return x - Math.floor(x);
};
const noise = (x) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash(i) * (1 - u) + hash(i + 1) * u;
};
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const grey = (v, a = 1) => `rgba(${v},${v},${v},${a})`;

/** A seeded random stream, for the trees' shapes. */
const stream = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const poly = (pts) => {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
};

// ── Trees, as outlines one unit tall, base at the origin, y up ───────────
const treeShapes = () => {
  const out = [];
  for (let v = 0; v < 12; v += 1) {
    const r = stream(1009 + v * 7919);
    const kind = v % 4;
    const pts = [];
    if (kind === 0 || kind === 3) {
      // A pine: jagged tiers narrowing to a point.
      const tiers = 7 + Math.floor(r() * 4);
      const w = (kind === 3 ? 0.17 : 0.25) + r() * 0.07;
      const trunk = 0.07;
      const side = (dir) => {
        const s = [];
        for (let i = 0; i < tiers; i += 1) {
          const y = trunk + ((1 - trunk) * i) / tiers;
          const wide = w * (1 - i / tiers) ** 0.85;
          s.push([dir * wide * (0.85 + r() * 0.3), y + r() * 0.02]);
          s.push([dir * wide * (0.42 + r() * 0.12), y + ((1 - trunk) / tiers) * (0.55 + r() * 0.2)]);
        }
        return s;
      };
      const left = side(-1);
      // Up the right, over the top, down the left.
      pts.push([0.025, 0], [0.025, trunk]);
      for (const p of side(1)) pts.push(p);
      pts.push([0, 1]);
      for (const p of left.reverse()) pts.push(p);
      pts.push([-0.025, trunk], [-0.025, 0]);
    } else {
      // A broadleaf: a lumpy crown on a trunk; tall and narrow for a poplar.
      const poplar = kind === 2;
      const cy = poplar ? 0.56 : 0.6;
      const rx = poplar ? 0.13 + r() * 0.04 : 0.32 + r() * 0.08;
      const ry = poplar ? 0.44 : 0.38;
      const tw = poplar ? 0.02 : 0.03;
      const p1 = r() * TAU;
      const p2 = r() * TAU;
      pts.push([tw, 0], [tw, cy - ry * 0.7]);
      const steps = 46;
      for (let i = 0; i <= steps; i += 1) {
        const a = -70 * DEG + ((320 * DEG) * i) / steps;
        const lump = 0.86 + 0.1 * Math.sin(5 * a + p1) + 0.07 * Math.sin(11 * a + p2) + r() * 0.07;
        pts.push([Math.cos(a) * rx * lump, cy + Math.sin(a) * ry * lump]);
      }
      pts.push([-tw, cy - ry * 0.7], [-tw, 0]);
    }
    out.push(poly(pts));
  }
  return out;
};

/**
 * Starts the ride on a canvas. The caller supplies the layout, with the
 * name's letter boxes and font, and forwards pointer input. Returns null
 * without a 2D context.
 */
export const createRide = (canvas, { reduced = false } = {}) => {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return null;
  let dead = false;

  const trees = treeShapes();

  // Grain, laid over the picture a little each frame.
  const grain = document.createElement("canvas");
  grain.width = 160;
  grain.height = 160;
  {
    const g = grain.getContext("2d");
    const img = g.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 26;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }
  const grainPattern = ctx.createPattern(grain, "repeat");

  // ── Where everything is ───────────────────────────────────────────────
  let W = 1;
  let H = 1;
  let dpr = 1;
  let layoutNow = null;
  let mm = 0.25; // CSS px per mm at the bike
  let roadY = 600; // where the tyres meet the road
  let horizon = 300;
  let bikeX = 0; // the page x of the point under the rear axle, once arrived
  let moon = [0, 0, 30];
  let stars = [];
  let sky = null;
  let vignette = null;
  let compact = false;

  const s = {
    t: 0,
    dist: 0, // how far the bike has come, mm
    scroll: 0, // the same, in px at the bike's depth
    cursor: null,
    pan: 0,
    dt: 0,
    boostAt: -10, // when the throttle last opened
    v: SPEED, // mm a second, now
    acc: 0, // mm a second², smoothed: pitches the bike
    surge: 0, // mm ahead of where it cruises, on the page
    frame: 0,
  };

  /** The throttle: open fast, held for a moment, closed gently. 0 to 1. */
  const boostOf = (since) => (since < 0 ? 0 : Math.min(smoothstep(0, 0.35, since), 1 - smoothstep(0.9, 2.1, since)));

  /** A layer's page y: its ground line at depth k, where the bike's is 1. */
  const yAt = (k) => horizon + (roadY - horizon) * k;
  /** The page x of a world x (px at the bike's depth) seen at depth k. */
  const xAt = (X, k) => W / 2 + (X - s.scroll) * k - s.pan * k;

  /** Where the tops of the name's letters are: the road runs just above them. */
  const inkTop = (layout) => {
    const font = layout.nameFont;
    const letters = layout.letters;
    if (!font || !letters?.length) return null;
    const probe = document.createElement("canvas").getContext("2d");
    probe.font = `${font.weight} ${font.size}px ${font.family}`;
    const m = probe.measureText("Hlh");
    const ascent = m.fontBoundingBoxAscent ?? font.size * 0.8;
    const descent = m.fontBoundingBoxDescent ?? font.size * 0.2;
    const ink = Math.max(m.actualBoundingBoxAscent || 0, font.size * 0.5);
    const first = Math.min(...letters.map((l) => l.top));
    const line = letters.filter((l) => l.top < first + font.size * 0.5);
    const baseline = Math.min(...line.map((l) => l.top + (l.height - (ascent + descent)) / 2 + ascent));
    return baseline - ink;
  };

  const place = (layout) => {
    compact = W <= 760;
    // Open sky between the nav and the helmet.
    const top = layout.navH + (compact ? 56 : 96);
    const ink = inkTop(layout);
    roadY = (ink ?? layout.nameTop) - (compact ? 6 : 12);
    const room = Math.max(roadY - top, 120);
    mm = Math.min(room / (TALL * 1.02), ((compact ? 0.8 : 0.4) * W) / (NOSE - TAIL));
    mm = clamp(mm, 0.07, 0.34);
    horizon = roadY - CAM_H * mm;
    const length = (NOSE - TAIL) * mm;
    let centre;
    if (compact) centre = W * 0.47;
    else {
      const clear = (layout.keep ? layout.keep[2] : W * 0.3) + 40 + length / 2;
      centre = clamp(W * 0.6, clear, W - length / 2 - W * 0.12);
    }
    bikeX = centre - ((NOSE + TAIL) / 2) * mm;

    // The moon, up in the open sky between the intro and the rider.
    if (compact) moon = [W * 0.16, top + 46, 20];
    else {
      const left = layout.keep ? layout.keep[2] : W * 0.3;
      moon = [lerp(left, bikeX + TAIL * mm, 0.55), top + (horizon - top) * 0.2, clamp(mm * 120, 18, 40)];
    }
    const sr = stream(77);
    stars = Array.from({ length: Math.round((W * horizon) / 9000) }, () => [sr() * W, sr() ** 1.6 * (horizon - 30), 0.4 + sr() * 0.9, sr() * TAU]);

    sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, "#000");
    sky.addColorStop(0.55, "#030303");
    sky.addColorStop(0.86, "#0b0b0b");
    sky.addColorStop(1, "#1a1a1a");
    vignette = ctx.createRadialGradient(W * 0.55, H * 0.5, Math.min(W, H) * 0.35, W * 0.55, H * 0.5, Math.max(W, H) * 0.8);
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(1, "rgba(0,0,0,0.55)");
  };

  // ── The world behind the bike ─────────────────────────────────────────
  const BANDS = [
    { k: 0.042, slot: 44, density: 0.62, tone: 12, size: [6500, 10000] },
    { k: 0.062, slot: 66, density: 0.42, tone: 9, size: [6500, 10500] },
    { k: 0.09, slot: 110, density: 0.34, tone: 7, size: [6500, 10000] },
    { k: 0.13, slot: 210, density: 0.3, tone: 5, size: [5500, 9000] },
  ];
  const BUSHES = { k: 0.34, slot: 300, density: 0.4, tone: 4, size: [1200, 2200] };
  const FENCE_K = 0.57;
  const LAMP_K = 0.6;
  const LAMP_EVERY = 5200; // px along the lamps' own depth

  const lamps = () => {
    const out = [];
    const span = LAMP_EVERY;
    const from = Math.floor((s.scroll * LAMP_K - W) / span) - 1;
    for (let i = from; i < from + 4 + W / span; i += 1) {
      const x = W / 2 + i * span + hash(i * 3.7) * span * 0.3 - s.scroll * LAMP_K - s.pan * LAMP_K;
      if (x > -200 && x < W + 200) out.push(x);
    }
    return out;
  };

  const drawSky = () => {
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizon + 1);
    // Stars, a little dimmed near the moon.
    for (const [x, y, size, phase] of stars) {
      const near = Math.hypot(x - moon[0], y - moon[1]) < moon[2] * 5 ? 0.35 : 1;
      const twinkle = 0.55 + 0.45 * Math.sin(s.t * 1.3 + phase * 7);
      ctx.fillStyle = grey(255, 0.55 * twinkle * near * (1 - y / horizon) ** 0.6);
      ctx.fillRect(x, y, size, size);
    }
    const [mx, my, mr] = moon;
    const halo = ctx.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 9);
    halo.addColorStop(0, grey(255, 0.14));
    halo.addColorStop(0.25, grey(255, 0.04));
    halo.addColorStop(1, grey(255, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(mx - mr * 9, my - mr * 9, mr * 18, mr * 18);
    const face = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
    face.addColorStop(0, "#f2f2f2");
    face.addColorStop(1, "#c8c8c8");
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, TAU);
    ctx.fill();
    // Its seas.
    ctx.fillStyle = grey(120, 0.22);
    for (const [dx, dy, r] of [[-0.3, -0.2, 0.32], [0.18, 0.05, 0.26], [-0.05, 0.38, 0.2], [0.35, -0.35, 0.14]]) {
      ctx.beginPath();
      ctx.arc(mx + dx * mr, my + dy * mr, r * mr, 0, TAU);
      ctx.fill();
    }
  };

  const ridge = (k, height, scale, tone, jag) => {
    ctx.beginPath();
    ctx.moveTo(0, horizon + 2);
    for (let x = 0; x <= W + 6; x += 6) {
      const X = (x - W / 2) / k + s.scroll + s.pan;
      const n = 0.38 * noise(X * k / scale) + 0.32 * noise((X * k) / (scale * 0.37)) + jag * noise((X * k) / (scale * 0.09));
      ctx.lineTo(x, horizon - height * n);
    }
    ctx.lineTo(W, horizon + 2);
    ctx.closePath();
    ctx.fillStyle = grey(tone);
    ctx.fill();
  };

  const drawTree = (shape, x, y, h, tone, rim) => {
    ctx.setTransform(dpr * h, 0, 0, -dpr * h, dpr * x, dpr * y);
    ctx.fillStyle = grey(tone);
    ctx.fill(shape);
    // Moonlight catching the edge that faces it.
    if (rim > 0) rimOf(shape, (light[0] * 1.5) / h, (light[1] * 1.5) / h, rim);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const drawBand = (band, index, rim) => {
    const { k, density, tone, size } = band;
    const slot = band.slot * (mm / 0.25);
    const offset = s.scroll * k + s.pan * k;
    const from = Math.floor((offset - W / 2 - 200) / slot);
    const to = Math.ceil((offset + W / 2 + 200) / slot);
    const base = yAt(k);
    for (let i = from; i <= to; i += 1) {
      const seed = i * 13.13 + index * 101.7;
      if (hash(seed) > density) continue;
      const x = W / 2 + i * slot + hash(seed + 1) * slot - offset;
      const h = lerp(size[0], size[1], hash(seed + 2)) * mm * k;
      const shape = trees[Math.floor(hash(seed + 3) * trees.length)];
      drawTree(shape, x, base + hash(seed + 4) * 3 * k * 10, h, tone, rim);
    }
  };

  const drawFence = () => {
    const k = FENCE_K;
    const base = yAt(k);
    const tall = 1050 * mm * k;
    const gap = 2600 * mm * k;
    const offset = s.scroll * k + s.pan * k;
    const from = Math.floor((offset - W / 2 - 40) / gap);
    const to = Math.ceil((offset + W / 2 + 40) / gap);
    ctx.strokeStyle = grey(20);
    ctx.lineWidth = Math.max(1, 14 * mm * k);
    // The wires, sagging a little between posts.
    for (const h of [0.52, 0.9]) {
      ctx.beginPath();
      for (let i = from; i <= to; i += 1) {
        const x0 = W / 2 + i * gap - offset;
        const y0 = base - tall * h;
        if (i === from) ctx.moveTo(x0, y0);
        else ctx.quadraticCurveTo(x0 - gap / 2, y0 + 3 * k, x0, y0);
      }
      ctx.stroke();
    }
    const wide = Math.max(2, 90 * mm * k);
    for (let i = from; i <= to; i += 1) {
      const x = W / 2 + i * gap - offset;
      const lean = (hash(i * 5.3) - 0.5) * 0.06;
      ctx.fillStyle = grey(15);
      ctx.beginPath();
      ctx.moveTo(x - wide / 2, base);
      ctx.lineTo(x - wide / 2 + tall * lean, base - tall);
      ctx.lineTo(x + wide / 2 + tall * lean, base - tall);
      ctx.lineTo(x + wide / 2, base);
      ctx.fill();
      ctx.fillStyle = grey(90, 0.2);
      ctx.fillRect(x - wide / 2 + tall * lean, base - tall, wide * 0.3, tall * 0.9);
    }
  };

  /** A street lamp on the far verge, its light pooled on the road. */
  const drawLamp = (x) => {
    const k = LAMP_K;
    const base = yAt(k);
    const topY = Math.max(horizon - (roadY - horizon) * 0.95, (layoutNow?.navH ?? 72) + 26);
    const wide = Math.max(3, 150 * mm * k);
    ctx.fillStyle = grey(17);
    ctx.beginPath();
    ctx.moveTo(x - wide / 2, base);
    ctx.lineTo(x - wide * 0.3, topY + 20);
    ctx.quadraticCurveTo(x - wide * 0.3, topY - 6, x + wide * 1.2, topY - 4);
    ctx.lineTo(x + wide * 4.2, topY);
    ctx.lineTo(x + wide * 4.2, topY + wide * 0.9);
    ctx.lineTo(x + wide * 1.2, topY + wide * 0.5);
    ctx.quadraticCurveTo(x + wide * 0.3, topY + wide * 0.5, x + wide * 0.3, topY + 20);
    ctx.lineTo(x + wide / 2, base);
    ctx.fill();
    const hx = x + wide * 3.4;
    const hy = topY + wide * 0.9;
    // The cone of light down to the road.
    ctx.globalCompositeOperation = "lighter";
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, hy, W, roadY + 40 - hy);
    ctx.clip();
    ctx.translate(hx, hy);
    ctx.scale((roadY - hy) * 0.5, roadY + 30 - hy);
    const cone = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    cone.addColorStop(0, grey(255, 0.09));
    cone.addColorStop(0.6, grey(255, 0.025));
    cone.addColorStop(1, grey(255, 0));
    ctx.fillStyle = cone;
    ctx.fillRect(-1, 0, 2, 1);
    ctx.restore();
    const glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, wide * 9);
    glow.addColorStop(0, grey(255, 0.85));
    glow.addColorStop(0.12, grey(255, 0.28));
    glow.addColorStop(1, grey(255, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(hx - wide * 9, hy - wide * 9, wide * 18, wide * 18);
    ctx.globalCompositeOperation = "source-over";
    return { x: hx, y: hy };
  };

  /** A soft pool of light on the road, between its far and near edges. */
  const pool = (x, rx, strength) => {
    const top = yAt(0.6);
    const bottom = yAt(1.16);
    const cy = (top + bottom) / 2 + (bottom - top) * 0.1;
    const ry = (bottom - top) * 0.7;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, W, bottom - top);
    ctx.clip();
    ctx.translate(x, cy);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, grey(255, strength));
    g.addColorStop(0.5, grey(255, strength * 0.35));
    g.addColorStop(1, grey(255, 0));
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  };

  const drawRoad = (beam, lampXs) => {
    const far = yAt(0.6);
    const edge = yAt(0.64);
    const near = yAt(1.16);
    // The far verge, then the tarmac.
    ctx.fillStyle = grey(6);
    ctx.fillRect(0, yAt(0.55), W, far - yAt(0.55));
    const tarmac = ctx.createLinearGradient(0, far, 0, near);
    tarmac.addColorStop(0, "#101010");
    tarmac.addColorStop(1, "#090909");
    ctx.fillStyle = tarmac;
    ctx.fillRect(0, far, W, near - far);
    ctx.fillStyle = grey(5);
    ctx.fillRect(0, near, W, H - near);

    // Seams across the road, slanting with depth.
    const every = 21000 * mm;
    const from = Math.floor((s.scroll - W) / every);
    ctx.strokeStyle = grey(4, 0.8);
    ctx.lineWidth = Math.max(1, 10 * mm);
    for (let i = from; i < from + 4 + (W * 2) / every; i += 1) {
      const X = i * every + hash(i) * every * 0.4;
      ctx.beginPath();
      ctx.moveTo(xAt(X, 0.6), far);
      ctx.lineTo(xAt(X, 1.16), near);
      ctx.stroke();
    }
    // Specks of grit, brighter in the light.
    const lit = (x) => {
      let v = 0;
      if (beam) v += Math.exp(-(((x - beam.cx) / beam.rx) ** 2) * 2) * beam.power;
      for (const lx of lampXs) v += Math.exp(-(((x - lx) / (roadY - horizon)) ** 2) * 1.5) * 0.7;
      return v;
    };
    const k = 0.92;
    const grit = 34;
    const offset = s.scroll * k + s.pan * k;
    for (let i = Math.floor((offset - W / 2) / grit); i < (offset + W / 2) / grit; i += 1) {
      const x = W / 2 + i * grit + hash(i * 1.7) * grit - offset;
      const y = lerp(far + 4, near - 2, hash(i * 2.9));
      const v = 0.03 + 0.35 * lit(x);
      ctx.fillStyle = grey(255, v * hash(i * 4.1));
      ctx.fillRect(x, y, 1.4, 1);
    }
    // The far edge line and the dashes down the middle.
    for (let x = 0; x < W; x += 24) {
      ctx.fillStyle = grey(255, 0.045 + 0.3 * lit(x + 12));
      ctx.fillRect(x, edge, 24, Math.max(1, 1.6 * (mm / 0.25)));
    }
    const dk = 0.86;
    const dy = yAt(dk);
    const dash = 1400 * mm * dk;
    const period = 3600 * mm * dk;
    const dOffset = s.scroll * dk + s.pan * dk;
    for (let i = Math.floor((dOffset - W / 2) / period) - 1; i < (dOffset + W / 2) / period + 1; i += 1) {
      const x = W / 2 + i * period - dOffset;
      const glow = lit(x + dash / 2);
      ctx.fillStyle = grey(255, 0.06 + 0.5 * glow);
      ctx.beginPath();
      ctx.moveTo(x, dy);
      ctx.lineTo(x + dash, dy);
      ctx.lineTo(x + dash * 1.01, dy + Math.max(1.5, 3.4 * (mm / 0.25)));
      ctx.lineTo(x + dash * 0.01, dy + Math.max(1.5, 3.4 * (mm / 0.25)));
      ctx.fill();
    }
    for (const lx of lampXs) pool(lx, (roadY - horizon) * 1.3, 0.12);
  };

  let light = [-0.6, 0.8]; // toward the moon (y up), for the trees' rims

  /** Lights the edge of a shape that faces (dx, dy): what it covers that its copy moved away doesn't. */
  const rimOf = (shape, dx, dy, alpha, rule = "nonzero") => {
    if (alpha < 0.01) return;
    ctx.save();
    ctx.clip(shape, rule);
    const cut = new Path2D();
    cut.rect(-1e5, -1e5, 2e5, 2e5);
    cut.addPath(shape, new DOMMatrix([1, 0, 0, 1, -dx, -dy]));
    ctx.fillStyle = grey(232, alpha);
    ctx.fill(cut, "evenodd");
    ctx.restore();
  };

  /** The headlight's beam into the dark ahead, and its light on the road. */
  const beamOf = (lens, power) => {
    const length = (NOSE - TAIL) * mm * 2.6;
    // aimed to meet the road a little over a bike length ahead
    const drop = Math.atan2(BIKE.lens[1] * mm, (NOSE - TAIL) * mm * 1.3);
    return { x: lens[0], y: lens[1], length, drop, cx: lens[0] + length * 0.5, rx: length * 0.32, power };
  };
  // The beam in the air, worked out once a size: a cone out of the lens, its
  // top edge near level, its bottom edge down on the road, soft all round.
  let beamPic = null;
  const beamPicOf = (b) => {
    const key = `${Math.round(b.length)}|${b.drop.toFixed(4)}`;
    if (beamPic?.key === key) return beamPic;
    const q = 3; // page px a picture px
    const L = b.length;
    const top = b.drop * 0.12;
    const bottom = b.drop * 1.08;
    const y0 = Math.floor((Math.tan(top - 0.14) * L) / q) - 1;
    const y1 = Math.ceil((BIKE.lens[1] * mm * 1.05) / q) + 1;
    const w = Math.ceil(L / q);
    const h = y1 - y0;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    const img = g.createImageData(w, h);
    for (let j = 0; j < h; j += 1) {
      for (let i = 0; i < w; i += 1) {
        const x = (i + 0.5) * q;
        const y = (j + y0 + 0.5) * q;
        const d = Math.hypot(x, y) / L;
        if (d >= 1) continue;
        const th = Math.atan2(y, x);
        const across = smoothstep(top - 0.12, top + 0.05, th) * (1 - smoothstep(bottom - 0.1, bottom + 0.16, th));
        const core = Math.exp(-(((th - (top + bottom) * 0.42) / ((bottom - top) * 0.55)) ** 2));
        const along = Math.exp(-d * 2.4) * (1 - d * d) * smoothstep(0, 0.012, d);
        const k = (j * w + i) * 4;
        img.data[k] = img.data[k + 1] = img.data[k + 2] = 255;
        img.data[k + 3] = 255 * 0.27 * across * (0.5 + 0.5 * core) * along;
      }
    }
    g.putImageData(img, 0, 0);
    beamPic = { key, canvas: c, x0: 0, y0: y0 * q, w: w * q, h: h * q };
    return beamPic;
  };
  const drawBeam = (b) => {
    ctx.globalCompositeOperation = "lighter";
    const pic = beamPicOf(b);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, roadY + 1);
    ctx.clip();
    ctx.globalAlpha = Math.min(1, b.power);
    ctx.drawImage(pic.canvas, b.x + pic.x0, b.y + pic.y0, pic.w, pic.h);
    ctx.restore();
    // The lamp itself: a tight bright core, a small halo.
    const r = 120 * mm;
    const glow = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
    glow.addColorStop(0, grey(255, 0.75 * Math.min(1, b.power)));
    glow.addColorStop(0.12, grey(255, 0.35 * b.power));
    glow.addColorStop(0.45, grey(255, 0.07 * b.power));
    glow.addColorStop(1, grey(255, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(b.x - r, b.y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = "source-over";
  };

  // ── Each frame ─────────────────────────────────────────────────────────
  const frameState = () => {
    const t = s.t;
    const distance = s.dist;
    // Seams in the road: each wheel takes a small jolt as it crosses one.
    const every = 21000;
    const jolt = (wheelX) => {
      const since = ((distance + wheelX) % every + every) % every; // mm past the last seam
      const tau = since / SPEED;
      return tau < 0.7 ? Math.exp(-tau * 7) * Math.sin(tau * 30) * 7 : 0;
    };
    const front = jolt(BIKE.front[0]);
    const rear = jolt(BIKE.rear[0]);
    const boost = boostOf(t - s.boostAt);
    // with the throttle open, the engine's buzz comes through the bike
    const bob = 2.5 * Math.sin(t * 1.7) + 1.5 * Math.sin(t * 2.9 + 1.3) - (front + rear) * 0.6 + boost * 0.8 * Math.sin(t * 37);
    // it squats and lifts its nose as it pulls, and dips it a little as it eases off
    const pitch = 0.0012 * Math.sin(t * 1.3) + (rear - front) * 0.00018 + 0.014 * clamp(s.acc / 12000, -0.5, 1);
    return { distance, bob, pitch, boost, beam: 1 };
  };

  const draw = () => {
    s.scroll = s.dist * mm;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    const f = frameState();
    // The camera keeps pace with the bike, a moment behind when it pulls away.
    const at = bikeX - s.pan + s.surge * mm;
    const centre = at + ((NOSE + TAIL) / 2) * mm;
    const bikeTop = roadY - 1000 * mm;
    // Light falls on the trees from the moon, behind and above.
    const mdx = moon[0] - centre;
    const mdy = -(moon[1] - bikeTop);
    const ml = Math.hypot(mdx, mdy) || 1;
    light = [mdx / ml, mdy / ml];

    drawSky();
    ridge(0.012, (roadY - horizon) * 0.42, 260, 11, 0.12);
    // Haze over the mountains, lit by the moon.
    const haze = ctx.createLinearGradient(0, horizon - (roadY - horizon) * 0.4, 0, horizon);
    haze.addColorStop(0, grey(26, 0));
    haze.addColorStop(1, grey(26, 0.3));
    ctx.fillStyle = haze;
    ctx.fillRect(0, horizon - (roadY - horizon) * 0.4, W, (roadY - horizon) * 0.4);
    ridge(0.03, (roadY - horizon) * 0.2, 30, 9, 0.5);
    // The fields, darkening toward the road.
    const fields = ctx.createLinearGradient(0, horizon, 0, yAt(0.6));
    fields.addColorStop(0, "#0c0c0c");
    fields.addColorStop(1, "#060606");
    ctx.fillStyle = fields;
    ctx.fillRect(0, horizon, W, yAt(0.6) - horizon + 1);
    BANDS.forEach((band, i) => drawBand(band, i, 0.02 + i * 0.012));
    drawBand(BUSHES, 9, 0.05);
    drawFence();

    const heads = lamps().map((x) => drawLamp(x));
    // The points gather into the bike once they've loaded; its lights come on as they do.
    const since = points ? (reduced ? 99 : s.t - pointsAt) : 0;
    const lit = points ? (reduced ? 1 : smoothstep(1.2, 2.9, since)) : 0;
    const lensPage = [at + BIKE.lens[0] * mm, roadY - (BIKE.lens[1] + f.bob) * mm];
    const beam = beamOf(lensPage, f.beam * lit);
    drawRoad(beam, heads.map((h) => h.x));
    pool(beam.cx, beam.rx, 0.24 * beam.power);

    if (points) {
      const reach = (NOSE - TAIL) * mm * 0.75;
      points.draw(ctx, {
        at,
        roadY,
        mm,
        dpr,
        bob: f.bob,
        pitch: f.pitch,
        turnRear: s.dist / BIKE.rRear,
        turnFront: s.dist / BIKE.rFront,
        t: since,
        dt: s.dt,
        speed: s.v * mm,
        boost: f.boost,
        cursor: s.cursor,
        lamps: heads.map((h) => ({ x: h.x, y: h.y, power: Math.exp(-(((h.x - centre) / reach) ** 2) * 1.6) })),
        reduced,
      });
    }
    if (lit > 0) {
      drawBeam(beam);
      // The tail light's glow.
      const tailPage = [at + BIKE.tailLight[0] * mm, roadY - (BIKE.tailLight[1] + f.bob) * mm];
      ctx.globalCompositeOperation = "lighter";
      const tg = ctx.createRadialGradient(tailPage[0], tailPage[1], 0, tailPage[0], tailPage[1], 90 * mm);
      tg.addColorStop(0, grey(255, 0.2 * lit));
      tg.addColorStop(1, grey(255, 0));
      ctx.fillStyle = tg;
      ctx.fillRect(tailPage[0] - 90 * mm, tailPage[1] - 90 * mm, 180 * mm, 180 * mm);
      ctx.globalCompositeOperation = "source-over";
    }

    // Film grain, then the edges darkened.
    if (grainPattern) {
      s.frame += 1;
      const ox = Math.floor(hash(Math.floor(s.frame / 2)) * 160);
      const oy = Math.floor(hash(Math.floor(s.frame / 2) + 0.5) * 160);
      ctx.setTransform(1, 0, 0, 1, -ox, -oy);
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = grainPattern;
      ctx.fillRect(ox, oy, canvas.width, canvas.height);
      ctx.globalAlpha = 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
    // Fading in at the start.
    const shown = reduced ? 1 : smoothstep(0, 1.1, s.t);
    if (shown < 1) {
      ctx.fillStyle = `rgba(0,0,0,${1 - shown})`;
      ctx.fillRect(0, 0, W, H);
    }
  };

  // ── Loop ───────────────────────────────────────────────────────────────
  let raf = 0;
  let last = 0;

  const tick = (dt) => {
    s.t += dt;
    s.dt = dt;
    const boost = boostOf(s.t - s.boostAt);
    const v = SPEED * (1 + BOOST * boost);
    s.acc += ((v - s.v) / Math.max(dt, 1e-3) - s.acc) * (1 - Math.exp(-dt * 6));
    s.v = v;
    s.dist += v * dt;
    s.surge += (SURGE * boost - s.surge) * (1 - Math.exp(-dt * 2.4));
    const want = s.cursor ? (s.cursor[0] / W - 0.5) * 28 : 0;
    s.pan += (want - s.pan) * (1 - Math.exp(-dt * 2.5));
  };

  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 1 / 20);
    last = now;
    tick(dt);
    draw();
  };

  const start = () => {
    if (reduced || raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };

  /** Whether a page point is on the bike. */
  const onBike = (x, y) => {
    const at = bikeX - s.pan + s.surge * mm;
    return x > at + TAIL * mm && x < at + NOSE * mm && y > roadY - BIKE.top * mm && y < roadY;
  };

  // The points load on their own; the road runs meanwhile.
  let points = null;
  let pointsAt = 0;
  loadBike()
    .then((sets) => {
      if (dead) return;
      points = createBikePoints(sets);
      pointsAt = s.t;
      if (!raf) draw();
    })
    .catch(() => {});

  return {
    resize(width, height, ratio, layout) {
      W = width;
      H = height;
      dpr = ratio;
      layoutNow = layout;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      place(layout);
      if (document.fonts && layout.nameFont) {
        const font = layout.nameFont;
        if (!document.fonts.check(`${font.weight} ${font.size}px ${font.family}`)) {
          document.fonts.ready.then(() => {
            if (dead || layoutNow !== layout) return;
            place(layout);
            if (!raf) draw();
          });
        }
      }
      if (reduced) {
        // The moment the picture holds: a lamp just ahead of the bike.
        s.t = 8;
        const lamp = W / 2 + LAMP_EVERY + hash(3.7) * LAMP_EVERY * 0.3;
        s.dist = (lamp - (bikeX + 1100 * mm)) / LAMP_K / mm;
      }
      draw();
    },
    start,
    stop,
    pointer(x, y) {
      if (reduced) return;
      s.cursor = [x, y];
    },
    leave() {
      s.cursor = null;
    },
    hits(x, y) {
      return !reduced && onBike(x, y);
    },
    cursor(x, y) {
      return !reduced && onBike(x, y) ? "pointer" : "";
    },
    grab() {
      return false;
    },
    release() {},
    /** A click: open the throttle. Clicking again while it's open keeps it open. */
    explode() {
      if (reduced) return;
      const now = boostOf(s.t - s.boostAt);
      const since = s.t - s.boostAt;
      if (since >= 0.35 && since < 0.9) {
        s.boostAt = s.t - 0.35; // held: hold it longer
        return;
      }
      // open it again from wherever it is now, without a jump
      let lo = 0;
      let hi = 0.35;
      for (let i = 0; i < 14; i += 1) {
        const mid = (lo + hi) / 2;
        if (smoothstep(0, 0.35, mid) < now) lo = mid;
        else hi = mid;
      }
      s.boostAt = s.t - lo;
    },
    destroy() {
      dead = true;
      stop();
    },
  };
};
