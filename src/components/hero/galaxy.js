/**
 * A dark world wrapped in a galaxy of orbiting light, drawn in white dust.
 *
 * At the centre hangs a dark sphere, its surface faintly speckled and its
 * edge catching a thin rim of light. Around it, a tilted disk of hundreds of
 * fine trails circles it, each a streak of light fading behind its head,
 * fast near the middle and slow further out, crossing in front of the sphere
 * below and passing behind it above. A bright ring hugs the sphere; dust and
 * soft glows fill the disk; a haze of faint clouds drifts around it; and old
 * stars are scattered across the whole page.
 *
 * The page opens with the dust swirling in from everywhere. Move the cursor
 * and the disk tilts toward it. Over the galaxy the cursor becomes a rogue
 * star: it tears a stream of light off the disk, winds it in along spiral
 * arms and spins it into a small galaxy of its own, which goes wherever it
 * goes; take it away and the stolen light slings back into orbit. Click and
 * the galaxy blows apart: a flash,
 * the dust flung across the page in spiral arms, a shockwave racing outward
 * and the stars rippling as it passes; then it all falls back into orbit.
 *
 * Units are the sphere's radius; the disk reaches about 5.5 of them. The
 * caller says where the centre sits and how big a unit is (see Hero.jsx).
 * Without WebGL the caller draws a still with drawGalaxyStill().
 */
import { clamp, smoothstep } from "../../lib/canvas";
import { POINT_FRAG, program } from "./gl";

const STRIDE = 8; // floats per vertex: aA (4) aB (value seed kind extra)
const TAU = Math.PI * 2;
const KIND = { star: 0, body: 1, trail: 2, sphere: 3, flare: 4, rogue: 5 };
const GLOW = 1; // a body grain drawn as a broad, faint glow

const VIEW = [0.36, 0.6]; // resting tilt (just above the disk) and roll (lower left to upper right)
const SPACING = 1.3; // CSS px between grains along a trail

/** A small seeded random generator, so the galaxy is the same on every visit. */
const seeded = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** How far the dust is thrown, `s` seconds into an explosion: out fast, back slowly. */
const blastAt = (s) => {
  if (s < 0 || s > 3.8) return 0;
  if (s < 0.45) return 1 - (1 - s / 0.45) ** 3;
  const k = (s - 0.45) / 3.35;
  return 1 - k * k * (3 - 2 * k);
};

/** Orbital speed at radius r: faster near the middle. */
const orbit = (r) => 0.55 / r ** 1.5;

/** Builds every grain for a sphere of radius `R` CSS px. */
const buildGeometry = (R) => {
  const rand = seeded(1610);
  const f = clamp(R / 75, 0.6, 1.6);
  const out = [];
  const push = (a, b, c, d, value, kind, extra = 0) => out.push(a, b, c, d, value, rand(), kind, extra);
  const bell = () => (rand() + rand() + rand()) / 1.5 - 1; // −1…1, mostly near 0
  const body = (r, a, h, value, flags = 0) => push(r, a, h, orbit(r), value, KIND.body, flags);

  // Background stars, placed on the screen as fractions of its size.
  for (let i = 0; i < 2000; i += 1) {
    const bright = rand() ** 3;
    const spiky = bright > 0.9 && rand() < 0.5;
    push(rand(), rand(), 0.6 + 2 * rand(), spiky ? 7 : 0.7 + bright, spiky ? 0.5 : 0.12 + 0.7 * bright, KIND.star, spiky ? 3 : 0);
  }

  // The trails: streaks of light on their orbits, brightest at the head.
  // Some inner ones close into whole rings.
  const trails = Math.round(220 * f);
  for (let id = 0; id < trails; id += 1) {
    const r = 1.3 + 6.4 * rand() ** 1.5;
    const whole = r < 3.5 && rand() < 0.18;
    const length = whole ? TAU : 0.3 + 1.7 * rand();
    const head = rand() * TAU;
    const speed = orbit(r) * (0.9 + 0.2 * rand());
    const bright = (0.45 + 0.55 * rand()) * (1.3 / r) ** 0.45 * (whole ? 0.45 : 1);
    const n = Math.max(8, Math.round((length * r * R) / SPACING));
    for (let k = 0; k < n; k += 1) {
      const behind = (k / n) * length;
      const fade = whole ? 1 : (1 - k / n) ** 1.4;
      push(r, head, behind, speed, bright * fade, KIND.trail, id);
    }
  }

  // A bright ring hugging the sphere.
  for (let i = 0, n = Math.round(3500 * f); i < n; i += 1) {
    const r = 1.22 + 0.35 * rand() ** 1.5;
    body(r, rand() * TAU, bell() * 0.01, 0.45 * (1.22 / r) ** 2);
  }

  // Dust filling the disk, thickest near the middle.
  for (let i = 0, n = Math.round(15000 * f); i < n; i += 1) {
    const r = 1.25 + 5.6 * rand() ** 1.6;
    body(r, rand() * TAU, bell() * (0.02 + 0.02 * r), (0.07 + 0.12 * rand()) * (1.4 / r) ** 0.6);
  }

  // Soft glows along the disk, so the grains melt into smooth light.
  for (let i = 0, n = Math.round(380 * f); i < n; i += 1) {
    const r = 1.3 + 5.5 * rand() ** 1.3;
    body(r, rand() * TAU, bell() * 0.05, 0.045 * (1.5 / r) ** 0.5, GLOW);
  }

  // Clouds drifting around the disk: clumps of faint dust.
  for (let c = 0; c < 46; c += 1) {
    const r = 2.5 + 6.5 * rand();
    const a = rand() * TAU;
    const h = bell() * 0.8;
    const size = 0.35 + 0.9 * rand();
    for (let i = 0, n = Math.round(110 * f); i < n; i += 1) {
      const x = Math.cos(a) * r + bell() * size * 1.6;
      const z = Math.sin(a) * r + bell() * size;
      body(Math.hypot(x, z), Math.atan2(z, x), h + bell() * size * 0.4, 0.05 + 0.08 * rand());
    }
    body(r, a, h, 0.03, GLOW);
  }

  // Old stars scattered across the whole page.
  for (let i = 0, n = Math.round(2600 * f); i < n; i += 1) {
    const r = 3 + 22 * rand() ** 1.4;
    const u = rand() * 2 - 1;
    const a = rand() * TAU;
    const s = Math.sqrt(1 - u * u);
    push(s * r, a, u * r * 0.7, 0.004, 0.12 + 0.3 * rand() ** 4, KIND.body);
  }

  // The sphere: grains over its whole surface, faintly mottled, with a
  // bright rim. Only the side facing us is drawn.
  const spots = Array.from({ length: 9 }, () => [bell(), bell(), bell(), 0.25 + 0.35 * rand()]);
  for (let i = 0, n = Math.round(9000 * f); i < n; i += 1) {
    const u = rand() * 2 - 1;
    const a = rand() * TAU;
    const s = Math.sqrt(1 - u * u);
    const [x, y, z] = [Math.cos(a) * s, u, Math.sin(a) * s];
    const mottle = spots.reduce((most, [sx, sy, sz, sr]) => Math.max(most, Math.exp(-((x - sx) ** 2 + (y - sy) ** 2 + (z - sz) ** 2) / (sr * sr))), 0);
    push(x, y, z, 0, (0.4 + 0.6 * rand()) * (0.35 + 0.65 * mottle), KIND.sphere);
  }

  // The flash at the heart of an explosion, and the rogue star at the cursor.
  push(0, 0, 0, 0, 1, KIND.flare);
  push(0, 0, 0, 0, 1, KIND.rogue);

  return { vertices: new Float32Array(out), total: out.length / STRIDE };
};

const VERT = `
precision highp float;
attribute vec4 aA;
attribute vec4 aB; // value, seed, kind, extra

uniform vec2 uRes;
uniform float uDpr;
uniform vec2 uCenter;   // the centre, CSS px
uniform float uScale;   // one unit (the sphere's radius), CSS px
uniform float uTime;
uniform vec2 uView;     // tilt, roll
uniform float uForm;    // the dust gathering, 0 → 1
uniform vec3 uBlast;    // an explosion: how far out the dust is, the flash, seconds since
uniform vec2 uWave;     // its shockwave: radius (units), strength
uniform vec3 uRogue;    // the rogue star at the cursor: where (units from the centre), how much light it has pulled
uniform vec4 uKeep;     // the intro copy's box: left, top, right, bottom (CSS px)
uniform vec3 uKeepSoft; // how far the dimming around it reaches, top of the name, bottom of the nav
uniform float uDot;
uniform float uMaxPoint;

varying float vAlpha;
varying float vShape;

float hash(float n) { return fract(sin(n) * 43758.5453123); }
float sq(float x) { return x * x; }

// Tilt the disk's frame toward us, then roll it.
vec3 view(vec3 p) {
  float ti = uView.x;
  float ro = uView.y;
  p = vec3(p.x, p.y * cos(ti) - p.z * sin(ti), p.y * sin(ti) + p.z * cos(ti));
  return vec3(p.x * cos(ro) - p.y * sin(ro), p.x * sin(ro) + p.y * cos(ro), p.z);
}

vec2 rotate(vec2 p, float a) {
  return vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a));
}

// The page opens with every grain scattered, swirling in to its place.
vec2 gather(vec2 q, float seed, inout float alpha) {
  vec2 start = (vec2(hash(seed + 3.1), hash(seed + 4.7)) - 0.5) * uRes / uScale * 1.2;
  float f = clamp(uForm * 1.4 - hash(seed + 8.9) * 0.4, 0.0, 1.0);
  f = 1.0 - pow(1.0 - f, 3.0);
  alpha *= mix(0.5, 1.0, f);
  return mix(rotate(start, 2.5 * f), q, f);
}

void main() {
  float value = aB.x;
  float seed = aB.y * 97.0;
  float kind = aB.z;
  float extra = aB.w;
  float t = uTime;

  vec2 q = vec2(0.0);
  float alpha = value;
  float size = 1.0;
  float sprite = 0.0; // a sprite's size in units
  float shape = 0.0;
  float depth = 1.0;  // > 0 in front of the sphere, < 0 behind it
  bool thrown = true; // flung out by an explosion

  if (kind < 0.5) {
    // A background star.
    vec2 s0 = aA.xy * uRes;
    q = vec2(s0.x - uCenter.x, uCenter.y - s0.y) / uScale;
    alpha = value * (0.7 + 0.3 * sin(t * aA.z + seed * 5.0));
    size = aA.w;
    shape = extra;
    depth = -1.0;
    thrown = false;
    // A passing shockwave stretches and squeezes space.
    float d = length(q);
    float width = 0.4 + 0.03 * uWave.x;
    float wave = uWave.y * exp(-sq((d - uWave.x) / width));
    q *= 1.0 + 0.05 * wave * sin((d - uWave.x) * 6.0 / width);
    alpha *= 1.0 + wave;
  } else if (kind < 1.5) {
    // Dust and glows in the disk, and stars across the page, all orbiting.
    float phi = aA.y + aA.w * t;
    vec3 v = view(vec3(aA.x * cos(phi), aA.z, aA.x * sin(phi)));
    q = v.xy;
    depth = v.z;
    alpha *= 0.82 + 0.18 * sin(t * (0.8 + 2.0 * hash(seed + 1.3)) + seed);
    // Past the bright ring, the dust crossing the face of the sphere is
    // thinned, so the sphere stays dark behind a few fine streaks.
    if (aA.x > 1.6) alpha *= mix(0.2, 1.0, smoothstep(0.9, 1.0, length(q)));
    if (extra > 0.5) {
      sprite = 0.6 + 0.9 * hash(seed + 2.2);
      shape = 1.0;
      // Kept off the sphere, so the disk crossing in front of it stays a
      // set of fine streaks instead of a grey wash.
      alpha *= smoothstep(1.1, 1.1 + sprite, length(q));
    }
    q = gather(q, seed, alpha);
  } else if (kind < 2.5) {
    // A trail: a streak of light following its head round the orbit, each
    // orbit tipped very slightly out of the disk so they cross and weave.
    float incl = (hash(extra * 1.7 + 0.3) - 0.5) * 0.1;
    float node = hash(extra * 2.3 + 1.1) * 6.2832;
    float phi = aA.y + aA.w * t - aA.z;
    vec3 v = view(vec3(aA.x * cos(phi), aA.x * incl * sin(phi - node), aA.x * sin(phi)));
    q = v.xy;
    depth = v.z;
    alpha *= 0.85 + 0.15 * sin(t * 1.5 + extra);
    alpha *= mix(0.45, 1.0, smoothstep(0.9, 1.0, length(q)));
    size = 0.85;
    q = gather(q, seed, alpha);
  } else if (kind < 3.5) {
    // The sphere, turning slowly; only its near side shows, darker in the
    // middle and catching light at the rim.
    float spin = t * 0.04;
    vec3 p = vec3(aA.x * cos(spin) + aA.z * sin(spin), aA.y, -aA.x * sin(spin) + aA.z * cos(spin));
    q = p.xy * 0.985;
    float rim = pow(1.0 - p.z, 3.0);
    alpha = value * (0.12 + 0.5 * rim) * smoothstep(0.0, 0.12, p.z) * uForm;
    size = 0.9;
    depth = 1.0;
    thrown = false;
  } else if (kind < 4.5) {
    // The flash at the heart of an explosion.
    alpha = uBlast.y;
    sprite = 3.0;
    shape = 2.0;
    thrown = false;
  } else {
    // The rogue star itself: a small four-pointed star at the cursor.
    q = uRogue.xy;
    alpha = smoothstep(0.0, 0.25, uRogue.z) * (0.85 + 0.15 * sin(t * 7.0));
    sprite = 44.0 / uScale;
    shape = 3.0;
    thrown = false;
  }

  if (thrown && uBlast.x > 0.0) {
    // Blown out across the page and wound into spiral arms, then pulled home.
    float r0 = max(length(q), 0.5);
    vec2 outward = normalize(q + (vec2(hash(seed + 9.7), hash(seed + 10.3)) - 0.5) * 0.5 + 0.0001);
    q += outward * uBlast.x * (1.0 + 12.0 * sq(hash(seed + 12.1)));
    q = rotate(q, uBlast.x * 1.2 * (1.0 + 1.5 / sqrt(r0)));
    alpha *= 1.0 + 0.6 * uBlast.x;
    depth = mix(depth, 1.0, uBlast.x);
  }

  if (kind > 0.5 && kind < 2.5 && uRogue.z > 0.001) {
    // The rogue star tears light off the disk. Some of what passes near it
    // (whole trails at a time) is pulled in, wound round along spiral arms
    // on the way, and spun into a small tilted disk round the star.
    float id = kind > 1.5 ? extra * 3.1 + 0.7 : seed;
    vec2 d = q - uRogue.xy;
    float b = length(d) * uScale; // CSS px
    float reach = 200.0 * (0.55 + 0.45 * uRogue.z);
    float pull = uRogue.z * smoothstep(reach, reach * 0.5, b) * step(hash(id + 21.7), 0.5);
    if (pull > 0.0) {
      float rr = 9.0 + 70.0 * pow(hash(id + 4.3), 0.9); // CSS px from the star
      float spin = 2.6 * sqrt(9.0 / rr);
      float ang = kind > 1.5
        ? hash(id + 8.1) * 6.2832 + t * spin - aA.z * 1.6 // a trail curls round as an arc
        : atan(d.y, d.x) + t * spin;
      vec2 ring = rotate(vec2(cos(ang), 0.42 * sin(ang)), -0.5) * rr / uScale;
      vec2 path = rotate(d, pull * 2.6) * (1.0 - pull);
      q = uRogue.xy + mix(path, ring, smoothstep(0.2, 1.0, pull));
      alpha *= mix(1.0, kind > 1.5 ? 0.5 : 1.2, pull);
      depth = mix(depth, 1.0, pull); // stolen light is drawn over the sphere
    }
  }

  // Anything behind the sphere is hidden by it.
  float behind = smoothstep(0.05, -0.05, depth);
  alpha *= 1.0 - behind * (1.0 - smoothstep(0.985, 1.01, length(q)));

  vec2 s = uCenter + vec2(q.x, -q.y) * uScale;
  gl_Position = vec4(s.x / uRes.x * 2.0 - 1.0, 1.0 - s.y / uRes.y * 2.0, 0.0, 1.0);

  // Dust runs across the whole page, dimmed only around the intro copy and
  // a little behind the name, so both stay easy to read.
  vec2 outside = max(max(uKeep.xy - s, s - uKeep.zw), 0.0);
  float keep = mix(0.2, 1.0, smoothstep(0.0, uKeepSoft.x, length(outside)));
  keep *= 1.0 - 0.4 * smoothstep(uKeepSoft.y - 30.0, uKeepSoft.y + 50.0, s.y);
  keep *= mix(0.45, 1.0, smoothstep(uKeepSoft.z * 0.5, uKeepSoft.z + 20.0, s.y));

  gl_PointSize = sprite > 0.0 ? min(sprite * uScale * uDpr, uMaxPoint) : uDot * size;
  vShape = shape;
  vAlpha = alpha * keep;
  if (vAlpha < 0.003) gl_PointSize = 0.0;
}
`;

const SKY_VERT = `
attribute vec2 aXY;
void main() { gl_Position = vec4(aXY, 0.0, 1.0); }
`;

/** Film grain, the light of the disk, drifting clouds, an explosion's flash and shockwave, and the rogue star's glow. */
const SKY_FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform float uTime;
uniform float uGrain;
uniform vec2 uHole;  // the centre, device px, from the bottom left
uniform float uR;    // one unit, device px
uniform vec2 uView;  // tilt, roll
uniform float uGlow;
uniform float uFlash;
uniform vec2 uWave;  // shockwave radius (units), strength
uniform vec4 uRogue; // the rogue star: device px from the bottom left, strength, device px per CSS px

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

float noise(vec2 x) {
  vec2 i = floor(x);
  vec2 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

float clouds(vec2 x) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += amp * noise(x);
    x = x * 2.03 + 17.1;
    amp *= 0.5;
  }
  return sum;
}

void main() {
  vec2 p = gl_FragCoord.xy;
  vec2 v = (p - uHole) / uR;
  float d = length(v);
  float sphere = 1.0 - smoothstep(0.98, 1.02, d);

  float n = hash(floor(p / uGrain) + floor(uTime * 20.0) * 7.31);
  float a = n * n * 0.03 * (1.0 - 0.6 * sphere);

  // The disk's light, stretched along it, and a glow round the sphere.
  float ro = -uView.y;
  vec2 w = vec2(v.x * cos(ro) - v.y * sin(ro), v.x * sin(ro) + v.y * cos(ro));
  float squash = max(sin(uView.x), 0.15);
  float plane = length(vec2(w.x, w.y / squash));
  float light = 0.26 * exp(-max(d - 1.0, 0.0) / 1.1) + 0.12 * exp(-plane / 3.2);

  // Faint clouds drifting around the disk.
  float c = clouds(vec2(w.x * 0.32, w.y * 0.55) + vec2(uTime * 0.012, 0.0));
  light += 0.11 * smoothstep(0.45, 0.85, c) * exp(-length(vec2(w.x, w.y / 0.6)) / 6.0);

  a += uGlow * light * (1.0 - 0.9 * sphere);

  float width = 0.4 + 0.03 * uWave.x;
  a += uFlash * 0.45 * exp(-d / 1.8) * (1.0 - sphere);
  a += uWave.y * 0.2 * exp(-pow((d - uWave.x) / width, 2.0)) * (1.0 - sphere);
  a += uWave.y * 0.04 * exp(-max(uWave.x - d, 0.0) / 1.5) * smoothstep(uWave.x + width, uWave.x - width, d) * (1.0 - sphere);

  // The rogue star's glow, and the faint haze of the light it has gathered.
  float ld = length(p - uRogue.xy) / uRogue.w;
  a += uRogue.z * (0.12 * exp(-ld / 10.0) + 0.05 * exp(-ld / 70.0));

  gl_FragColor = vec4(1.0, 1.0, 1.0, clamp(a, 0.0, 1.0));
}
`;

const approach = (value, target, rate, dt) => value + (target - value) * (1 - Math.exp(-rate * dt));

/**
 * Starts the galaxy on `canvas`. Returns null when WebGL is unavailable.
 * The caller supplies the layout and forwards pointer input.
 */
export const createGalaxy = (canvas, { reduced = false } = {}) => {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    premultipliedAlpha: false,
    powerPreference: "high-performance",
  });
  if (!gl) return null;

  let dots;
  let sky;
  try {
    dots = program(gl, VERT, POINT_FRAG);
    sky = program(gl, SKY_VERT, SKY_FRAG);
  } catch (error) {
    console.error(error);
    return null;
  }

  const dotBuffer = gl.createBuffer();
  const quadBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aA = gl.getAttribLocation(dots.p, "aA");
  const aB = gl.getAttribLocation(dots.p, "aB");
  const aXY = gl.getAttribLocation(sky.p, "aXY");
  const maxPoint = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)?.[1] || 256;

  const state = {
    W: 1,
    H: 1,
    dpr: 1,
    layout: null,
    builtFor: 0,
    total: 0,
    clock: reduced ? 40 : 0,
    last: 0,
    running: false,
    frame: 0,
    pointer: { x: -1e4, y: -1e4, inside: false, movedAt: -1e9 },
    view: VIEW.slice(),
    lean: [0, 0], // CSS px
    rogue: [-1e4, -1e4], // CSS px: the rogue star, following the cursor
    rogueOn: 0, // how much light it has pulled in, 0 → 1
    blastAt: -1e9,
  };

  const build = (R) => {
    const geometry = buildGeometry(R);
    gl.bindBuffer(gl.ARRAY_BUFFER, dotBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, geometry.vertices, gl.STATIC_DRAW);
    Object.assign(state, { total: geometry.total, builtFor: R });
  };

  /** The centre in CSS px, leaning toward the cursor. */
  const centre = () => [state.layout.cx + state.lean[0], state.layout.cy + state.lean[1]];

  /** Whether (x, y) is over the galaxy, and clear of the intro copy. */
  const hits = (x, y) => {
    if (!state.layout) return false;
    const [cx, cy] = centre();
    const [left, top, right, bottom] = state.layout.keep;
    const onCopy = x > left - 16 && x < right + 16 && y > top - 16 && y < bottom + 16;
    return !onCopy && Math.hypot(x - cx, y - cy) < state.layout.R * 6;
  };

  /** The explosion's state right now. */
  const blast = () => {
    const age = state.clock - state.blastAt;
    if (reduced || age < 0 || age > 4) return { out: 0, flash: 0, age: -1, wave: [0, 0] };
    return {
      out: blastAt(age),
      flash: 1.6 * Math.exp(-age * 3),
      age,
      wave: [1 + age * 12, Math.exp(-age * 1.1) * smoothstep(0, 0.08, age)],
    };
  };

  const draw = () => {
    const { W, H, dpr, layout } = state;
    if (!layout) return;
    const t = state.clock;
    const { R } = layout;
    const [cx, cy] = centre();
    const form = reduced ? 1 : smoothstep(0.1, 3, t);
    const boom = blast();

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);

    // The sky: grain, light, clouds, flash and shockwave.
    gl.useProgram(sky.p);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.enableVertexAttribArray(aXY);
    gl.vertexAttribPointer(aXY, 2, gl.FLOAT, false, 0, 0);
    const k = sky.uniforms;
    gl.uniform1f(k.uTime, reduced ? 0 : t);
    gl.uniform1f(k.uGrain, Math.max(1, Math.round(dpr * 1.5)));
    gl.uniform2f(k.uHole, cx * dpr, (H - cy) * dpr);
    gl.uniform1f(k.uR, R * dpr);
    gl.uniform2f(k.uView, ...state.view);
    gl.uniform1f(k.uGlow, form);
    gl.uniform1f(k.uFlash, Math.min(1, boom.flash));
    gl.uniform2f(k.uWave, ...boom.wave);
    gl.uniform4f(k.uRogue, state.rogue[0] * dpr, (H - state.rogue[1]) * dpr, state.rogueOn, dpr);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(aXY);

    // The dust, added together like light.
    gl.useProgram(dots.p);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.bindBuffer(gl.ARRAY_BUFFER, dotBuffer);
    gl.enableVertexAttribArray(aA);
    gl.enableVertexAttribArray(aB);
    gl.vertexAttribPointer(aA, 4, gl.FLOAT, false, STRIDE * 4, 0);
    gl.vertexAttribPointer(aB, 4, gl.FLOAT, false, STRIDE * 4, 16);
    const u = dots.uniforms;
    gl.uniform2f(u.uRes, W, H);
    gl.uniform1f(u.uDpr, dpr);
    gl.uniform2f(u.uCenter, cx, cy);
    gl.uniform1f(u.uScale, R);
    gl.uniform1f(u.uTime, t);
    gl.uniform2f(u.uView, ...state.view);
    gl.uniform1f(u.uForm, form);
    gl.uniform3f(u.uBlast, boom.out, boom.flash, boom.age);
    gl.uniform2f(u.uWave, ...boom.wave);
    gl.uniform3f(u.uRogue, (state.rogue[0] - cx) / R, (cy - state.rogue[1]) / R, state.rogueOn);
    gl.uniform4f(u.uKeep, ...layout.keep);
    gl.uniform3f(u.uKeepSoft, 80, layout.nameTop, layout.navH);
    gl.uniform1f(u.uDot, clamp(R * 0.017, 1, 1.5) * dpr);
    gl.uniform1f(u.uMaxPoint, maxPoint);
    gl.drawArrays(gl.POINTS, 0, state.total);
    gl.disableVertexAttribArray(aA);
    gl.disableVertexAttribArray(aB);
  };

  const update = (dt) => {
    const { pointer, layout, W, H } = state;
    const t = state.clock;
    const active = pointer.inside && t - pointer.movedAt < 4;

    // The disk tilts toward the cursor, and sways a little when left alone.
    const nx = clamp((pointer.x - layout.cx) / (W * 0.5), -1, 1);
    const ny = clamp((pointer.y - layout.cy) / (H * 0.5), -1, 1);
    const view = active
      ? [VIEW[0] - ny * 0.3, VIEW[1] - nx * 0.2]
      : [VIEW[0] + 0.05 * Math.sin(t * 0.13), VIEW[1] + 0.04 * Math.sin(t * 0.09)];
    state.view = state.view.map((v, i) => approach(v, view[i], 1.6, dt));

    // It leans a little toward the cursor.
    const lean = active
      ? [clamp((pointer.x - layout.cx) * 0.04, -30, 30), clamp((pointer.y - layout.cy) * 0.04, -30, 30)]
      : [0, 0];
    state.lean = state.lean.map((v, i) => approach(v, lean[i], 1.2, dt));

    // Over the galaxy the cursor becomes the rogue star. It pulls light in
    // slowly and lets it go a little faster; once taken away, it stays put
    // while the light falls back.
    const over = pointer.inside && hits(pointer.x, pointer.y);
    state.rogueOn = approach(state.rogueOn, over ? 1 : 0, over ? 1.1 : 1.8, dt);
    const at = [pointer.x, pointer.y];
    if (state.rogueOn < 0.01) state.rogue = at;
    else if (over) state.rogue = state.rogue.map((v, i) => approach(v, at[i], 16, dt));
  };

  const tick = (now) => {
    if (!state.running) return;
    const dt = Math.min(0.05, (now - state.last) / 1000 || 0);
    state.last = now;
    state.clock += dt;
    if (state.layout) {
      update(dt);
      draw();
    }
    state.frame = requestAnimationFrame(tick);
  };

  const stop = () => {
    state.running = false;
    cancelAnimationFrame(state.frame);
  };

  return {
    resize(W, H, dpr, layout) {
      Object.assign(state, { W, H, dpr, layout });
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      if (!state.builtFor || Math.abs(layout.R / state.builtFor - 1) > 0.15) build(layout.R);
      draw();
    },
    start() {
      if (reduced || state.running) return;
      state.running = true;
      state.last = performance.now();
      state.frame = requestAnimationFrame(tick);
    },
    stop,
    pointer(x, y) {
      Object.assign(state.pointer, { x, y, inside: true, movedAt: state.clock });
    },
    leave() {
      state.pointer.inside = false;
    },
    hits,
    /** Blows the galaxy apart, unless it is still falling back together. */
    explode() {
      if (reduced || !state.layout || state.clock - state.blastAt < 3) return;
      state.blastAt = state.clock;
    },
    destroy() {
      stop();
      gl.deleteBuffer(dotBuffer);
      gl.deleteBuffer(quadBuffer);
      gl.deleteProgram(dots.p);
      gl.deleteProgram(sky.p);
    },
  };
};

/** A still drawing for browsers without WebGL: the disk's orbits and the dark sphere. */
export const drawGalaxyStill = (canvas, W, H, dpr, layout) => {
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { cx, cy, R } = layout;
  const [tilt, roll] = VIEW;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(cx, cy, R, cx, cy, R * 5);
  glow.addColorStop(0, "rgba(255,255,255,0.3)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const rand = seeded(7);
  const orbitPath = (r, from, to) => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * R, r * R * Math.sin(tilt), -roll, from, to);
    ctx.stroke();
  };
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 70; i += 1) {
    const r = 1.3 + 5.5 * rand() ** 1.4;
    ctx.globalAlpha = 0.5 * (1.3 / r) ** 0.5;
    orbitPath(r, 0, TAU);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.fill();
  // The near half of each orbit passes in front of the sphere.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.clip();
  const rand2 = seeded(7);
  for (let i = 0; i < 70; i += 1) {
    const r = 1.3 + 5.5 * rand2() ** 1.4;
    ctx.globalAlpha = 0.5 * (1.3 / r) ** 0.5;
    orbitPath(r, 0, Math.PI);
  }
  ctx.restore();
  ctx.globalAlpha = 1;

  // Dim the dust behind the intro copy.
  const [left, top, right, bottom] = layout.keep;
  ctx.fillStyle = "rgba(0,0,0,0.75)";
  ctx.fillRect(left - 24, top - 24, right - left + 48, bottom - top + 48);
};
