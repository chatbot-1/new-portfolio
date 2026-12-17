/**
 * The hero apparition: a phantom rider and motorcycle made of ~42k dots.
 *
 * They gather out of static and sway in 3D, trailed by a faint double of
 * themselves. The rider's head turns to watch the cursor, eyes faintly lit;
 * linger and the headlight sputters on and the eyes ignite. Ash and wisps rise
 * through the dark, the wheels sink into a low fog, smoke lifts off the rider,
 * and every so often the whole thing fades almost out of existence. Behind it
 * all a galaxy turns around a black hole (see galaxy.js).
 *
 * The dots come from src/assets/apparition.bin (see scripts/build-apparition.py);
 * no photo ships with the site. Raw WebGL keeps it light; without WebGL the
 * caller draws a still with drawApparitionStill().
 */

import { createGalaxy } from "./galaxy";
import { POINT_FRAG, program } from "./gl";

const STRIDE = 7; // floats per vertex: x y z value seed kind part
const COUNTS = { smoke: 1300, exhaust: 160, beam: 1100, ash: 650, fog: 240 };
const ASSEMBLE_S = 2.6;

const KIND = { dot: 0, smoke: 1, light: 2, exhaust: 3, beam: 4, ash: 5, fog: 6 };
const PART_HEAD = 2;

/** Reads the binary point cloud written by scripts/build-apparition.py. */
export const loadApparition = async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Apparition data failed to load (${response.status})`);
  const buffer = await response.arrayBuffer();
  const view = new DataView(buffer);
  const magic = String.fromCharCode(...new Uint8Array(buffer, 0, 4));
  if (magic !== "APP3") throw new Error("Apparition data is in an unknown format");

  const count = view.getUint32(4, true);
  const lightCount = view.getUint32(8, true);
  const f = (i) => view.getFloat32(12 + i * 4, true);
  const [range, zMin, zMax] = [f(0), f(1), f(2)];
  const lights = [];
  for (let i = 0; i < lightCount; i += 1) {
    const o = 68 + i * 16;
    lights.push([0, 4, 8, 12].map((k) => view.getFloat32(o + k, true)));
  }

  const start = 68 + lightCount * 16;
  const points = new Float32Array(count * 5);
  for (let i = 0; i < count; i += 1) {
    const o = start + i * 7;
    points[i * 5] = (view.getUint16(o, true) / 65535) * 2 * range - range;
    points[i * 5 + 1] = (view.getUint16(o + 2, true) / 65535) * 2 * range - range;
    points[i * 5 + 2] = zMin + (view.getUint8(o + 4) / 255) * (zMax - zMin);
    points[i * 5 + 3] = view.getUint8(o + 5) / 255;
    points[i * 5 + 4] = view.getUint8(o + 6);
  }
  return {
    count,
    points,
    lights,
    neck: [f(3), f(4), f(5)],
    top: f(6),
    bottom: f(7),
    left: f(8),
    right: f(9),
    exhaust: [f(10), f(11), f(12)],
  };
};

/** Points on the rider's outline: where the spectral smoke rises from. */
const outlinePoints = (data) => {
  const { count, points } = data;
  const cell = 0.09;
  const key = (x, y) => `${Math.round(x / cell)},${Math.round(y / cell)}`;
  const filled = new Set();
  for (let i = 0; i < count; i += 1) filled.add(key(points[i * 5], points[i * 5 + 1]));
  const edge = [];
  const reach = cell * 1.5;
  for (let i = 0; i < count; i += 1) {
    if (points[i * 5 + 4] < 1) continue; // the bike doesn't smoulder
    const x = points[i * 5];
    const y = points[i * 5 + 1];
    if (!filled.has(key(x, y + reach)) || !filled.has(key(x + reach, y)) || !filled.has(key(x - reach, y))) {
      edge.push(i);
    }
  }
  return edge;
};

const buildVertices = (data) => {
  const { count, points, lights, exhaust, left, right, top, bottom } = data;
  const total = count + lights.length + Object.values(COUNTS).reduce((a, b) => a + b, 0);
  const vertices = new Float32Array(total * STRIDE);
  let n = 0;
  const push = (x, y, z, value, kind, part = 0) => {
    vertices.set([x, y, z, value, Math.random(), kind, part], n * STRIDE);
    n += 1;
  };
  const span = (lo, hi) => lo + Math.random() * (hi - lo);

  for (let i = 0; i < count; i += 1) {
    const o = i * 5;
    push(points[o], points[o + 1], points[o + 2], points[o + 3], KIND.dot, points[o + 4]);
  }
  const edge = outlinePoints(data);
  for (let s = 0; s < COUNTS.smoke && edge.length; s += 1) {
    const o = edge[(Math.random() * edge.length) | 0] * 5;
    push(points[o], points[o + 1], points[o + 2], 1, KIND.smoke, points[o + 4]);
  }
  // The headlight first, then the rider's eyes, which turn with the head.
  lights.forEach(([x, y, z, size], i) => push(x, y, z, size, KIND.light, i === 0 ? 0 : PART_HEAD));
  for (let s = 0; s < COUNTS.exhaust; s += 1) push(...exhaust, 1, KIND.exhaust);
  const [lx, ly, lz] = lights[0] || [0, 0, 0];
  for (let s = 0; s < COUNTS.beam; s += 1) push(lx, ly, lz, 1, KIND.beam);
  // Ash rising through the dark; one in twelve is a brighter wisp.
  for (let s = 0; s < COUNTS.ash; s += 1) {
    push(span(left - 3, right + 3), span(bottom - 0.6, top + 1.6), span(-1.2, 1.2), Math.random() < 0.08 ? 2 : 1, KIND.ash);
  }
  for (let s = 0; s < COUNTS.fog; s += 1) {
    push(span(left - 1.4, right + 1.4), span(bottom - 0.3, bottom + 0.4), span(-0.9, 0.9), 1, KIND.fog);
  }
  return { vertices: vertices.subarray(0, n * STRIDE), total: n };
};

const DOT_VERT = `
precision highp float;
attribute vec3 aPos;
attribute vec4 aInfo; // value (brightness, or a light's size), seed, kind, part

uniform vec2 uRes;      // canvas size, CSS px
uniform float uDpr;
uniform vec2 uCenter;   // where the model's origin lands, CSS px
uniform float uScale;   // CSS px per model unit
uniform float uTime;
uniform vec2 uTurn;     // the whole scene: yaw, pitch
uniform vec2 uLook;     // the rider's head: yaw, pitch
uniform vec3 uNeck;     // the head turns about this point
uniform float uForm;    // assembly, 0 → 1.2
uniform float uBurst;   // scatter, 0 → 1
uniform vec3 uPointer;  // x, y (CSS px), presence 0 → 1
uniform vec4 uBounds;   // left, right, bottom, top
uniform float uDot;     // dot size, device px
uniform float uGain;
uniform float uLight;   // headlight and eyes, 0 → 1
uniform float uEcho;    // 1 while drawing the faint double
uniform vec2 uShift;    // the double's offset, CSS px
uniform vec3 uGlitch;   // band centre y, half height, shift (CSS px)
uniform float uFlicker;
uniform vec4 uKeep;     // fade left of x, fade width, fade below y, top of the name

varying float vAlpha;
varying float vShape;   // 0 crisp dot, 1 soft blob, 2 flare

const float PI = 3.14159265;

float hash(float n) { return fract(sin(n) * 43758.5453123); }

vec3 turn(vec3 q, float yaw, float pitch) {
  q = vec3(q.x * cos(yaw) + q.z * sin(yaw), q.y, -q.x * sin(yaw) + q.z * cos(yaw));
  return vec3(q.x, q.y * cos(pitch) + q.z * sin(pitch), -q.y * sin(pitch) + q.z * cos(pitch));
}

void main() {
  float value = aInfo.x;
  float seed = aInfo.y * 97.0;
  float kind = aInfo.z;
  bool head = aInfo.w > 1.5;
  float t = uTime;
  vec3 p = aPos;
  float alpha = 1.0;
  float grow = 1.0;
  float bottom = uBounds.z;

  // The double is only the figure itself.
  if (uEcho > 0.5 && kind > 0.5) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vAlpha = 0.0;
    vShape = 0.0;
    return;
  }

  if (kind < 0.5) {
    p += 0.009 * vec3(sin(t * 1.7 + seed * 9.1), cos(t * 1.3 + seed * 5.7), sin(t * 1.1 + seed * 2.3));
    // The wheels never quite touch the ground: they melt into the fog.
    float low = 1.0 - smoothstep(bottom, bottom + 0.8, aPos.y);
    low *= low;
    float life = fract(t * 0.07 + hash(seed) * 3.0);
    p += vec3(sin(t * 0.6 + seed) * 0.5 * life, life * 0.5, cos(t * 0.5 + seed) * 0.3 * life) * low;
    alpha *= mix(1.0, sin(life * PI), low);
  } else if (kind < 1.5) {
    // Smoke curls up and away from the rider, thinning as it goes.
    float life = fract(t * (0.05 + 0.05 * hash(seed + 1.0)) + hash(seed + 2.0));
    float curl = sin(life * 5.0 + seed + t * 0.7) * 0.22;
    p += vec3(sign(p.x - uNeck.x) * 0.22 * life + curl * life, (0.7 + 0.6 * hash(seed + 7.0)) * life, 0.0);
    alpha = sin(life * PI) * (1.0 - life);
    grow = 1.0 + life * 2.0;
  } else if (kind > 2.5 && kind < 3.5) {
    // Exhaust: a few faint wisps that drift back, curl up and thin out.
    float life = fract(t * 0.14 + hash(seed + 1.0));
    float curl = sin(life * 4.0 + seed + t * 0.6) * 0.12 * life;
    p += vec3(-life * (0.35 + 0.35 * hash(seed + 2.0)) + curl * 0.5,
      life * (0.5 + 0.4 * hash(seed + 5.0)) + curl,
      (hash(seed + 3.0) - 0.5) * 0.3 * life);
    alpha = smoothstep(0.0, 0.25, life) * pow(1.0 - life, 1.5);
    grow = 2.0 + life * 7.0;
  } else if (kind > 3.5 && kind < 4.5) {
    // Dust hanging in the headlight's cone.
    float along = fract(hash(seed + 1.0) + t * 0.025);
    float a = hash(seed + 2.0) * 6.2832;
    float rad = sqrt(hash(seed + 3.0));
    vec3 dir = normalize(vec3(1.0, -0.1, 0.35));
    vec3 u1 = normalize(cross(dir, vec3(0.0, 1.0, 0.0)));
    vec3 u2 = cross(u1, dir);
    p += dir * along * 3.4 + (u1 * cos(a) + u2 * sin(a)) * (0.05 + along * 0.8) * rad;
    p += 0.04 * vec3(sin(t * 0.7 + seed), cos(t * 0.5 + seed), 0.0);
    alpha = (1.0 - along) * (0.4 + 0.6 * hash(seed + 4.0)) * uLight;
  } else if (kind > 4.5 && kind < 5.5) {
    // Ash and wisps rising, wandering, twinkling.
    float height = uBounds.w - bottom + 2.2;
    float life = fract(hash(seed + 1.0) + t * (0.012 + 0.018 * hash(seed + 2.0)));
    p.y = bottom - 0.6 + life * height;
    p.x += sin(t * 0.3 + seed) * 0.35 + sin(t * 0.11 + seed * 3.0) * 0.5;
    alpha = sin(life * PI) * (0.35 + 0.65 * (0.5 + 0.5 * sin(t * (1.0 + 2.0 * hash(seed + 3.0)) + seed * 7.0)));
  } else if (kind > 5.5) {
    // Ground fog, rolling slowly sideways.
    float width = uBounds.y - uBounds.x + 2.8;
    float life = fract(hash(seed + 1.0) + t * (0.008 + 0.01 * hash(seed + 2.0)));
    p.x = uBounds.x - 1.4 + life * width;
    p.y += sin(t * 0.4 + seed) * 0.05;
    alpha = sin(life * PI);
  }

  // The rider's head (and eyes) turn on their own.
  if (head) p = turn(p - uNeck, uLook.x, uLook.y) + uNeck;

  // The whole scene sways; ambient ash and fog stay put.
  if (kind < 4.5) p = turn(p, uTurn.x, uTurn.y);

  // Assemble out of the static.
  vec3 start = (vec3(hash(seed + 3.1), hash(seed + 4.7), hash(seed + 6.3)) - 0.5) * vec3(11.0, 7.0, 5.0);
  float delay = hash(seed + 8.9) * 0.5 + 0.2 * (1.0 - smoothstep(bottom, bottom + 3.0, aPos.y));
  float f = clamp((uForm - delay) / 0.5, 0.0, 1.0);
  f = 1.0 - pow(1.0 - f, 3.0);
  if (kind < 1.5) {
    p = mix(start, p, f);
    alpha *= mix(0.12, 1.0, f);
  } else {
    alpha *= smoothstep(0.4, 1.15, uForm);
  }

  // Scatter.
  vec3 dir = normalize(vec3(hash(seed + 9.7), hash(seed + 10.3), hash(seed + 11.9)) - 0.5 + 0.0001);
  if (kind < 4.5) p += dir * uBurst * (0.6 + 2.6 * hash(seed + 12.1));

  float persp = 6.0 / (6.0 - p.z);
  vec2 s = uCenter + vec2(p.x, -p.y) * uScale * persp + uShift;

  // The cursor stirs the dots like a hand through smoke.
  vec2 d = s - uPointer.xy;
  float radius = uScale * 0.45;
  float stir = uPointer.z * exp(-dot(d, d) / (radius * radius));
  vec2 away = normalize(d + 0.001);
  s += (away * 0.03 + vec2(-away.y, away.x) * 0.1) * stir * uScale;

  // A torn line of signal.
  s.x += step(abs(s.y - uGlitch.x), uGlitch.y) * uGlitch.z;

  gl_Position = vec4(s.x / uRes.x * 2.0 - 1.0, 1.0 - s.y / uRes.y * 2.0, 0.0, 1.0);

  float keep = smoothstep(uKeep.x, uKeep.x + uKeep.y, s.x) * (1.0 - smoothstep(uKeep.z - 40.0, uKeep.z, s.y));
  keep *= 1.0 - 0.45 * smoothstep(uKeep.w - 30.0, uKeep.w + 50.0, s.y);

  vShape = 1.0;
  if (kind < 0.5) {
    gl_PointSize = uDot * persp * (0.8 + 0.5 * value);
    float depth = 0.65 + 0.35 * smoothstep(-0.6, 0.4, p.z);
    vAlpha = alpha * (0.14 + 0.86 * value) * depth * uGain * keep * (1.0 + stir);
    vShape = 0.0;
  } else if (kind < 1.5) {
    gl_PointSize = uDot * 4.0 * grow;
    vAlpha = alpha * 0.16 * keep * f;
  } else if (kind < 2.5) {
    // The eyes are never quite dark; the headlight is.
    gl_PointSize = value * uScale * 2.6 * uDpr;
    vAlpha = (head ? 0.28 + 0.72 * uLight : uLight) * keep * smoothstep(1.0, 1.2, uForm);
    vShape = 2.0;
  } else if (kind < 3.5) {
    gl_PointSize = uDot * 3.0 * grow;
    vAlpha = alpha * 0.06 * keep;
  } else if (kind < 4.5) {
    gl_PointSize = uDot * persp * 0.9;
    vAlpha = alpha * 0.55 * keep;
    vShape = 0.0;
  } else if (kind < 5.5) {
    bool wisp = value > 1.5;
    gl_PointSize = uDot * persp * (wisp ? 7.0 : 0.9 + hash(seed + 5.0));
    vAlpha = alpha * (wisp ? 0.3 : 0.45) * keep;
    vShape = wisp ? 1.0 : 0.0;
  } else {
    gl_PointSize = uDot * (14.0 + 16.0 * hash(seed + 3.0));
    vAlpha = alpha * 0.045 * keep;
  }
  vAlpha *= uFlicker;
}
`;

const STATIC_VERT = `
attribute vec2 aXY;
void main() { gl_Position = vec4(aXY, 0.0, 1.0); }
`;

const STATIC_FRAG = `
precision mediump float;
uniform float uTime;
uniform float uAmount;
uniform float uGrain;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 cell = floor(gl_FragCoord.xy / uGrain);
  float n = hash(cell + floor(uTime * 20.0) * 7.31);
  gl_FragColor = vec4(1.0, 1.0, 1.0, n * n * uAmount);
}
`;

const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const clamp1 = (v) => Math.max(-1, Math.min(1, v));
const approach = (value, target, rate, dt) => value + (target - value) * (1 - Math.exp(-rate * dt));

/** Scatter envelope: out fast, back slowly. */
const burstAt = (s) => {
  if (s < 0 || s > 2.2) return 0;
  if (s < 0.22) return 1 - (1 - s / 0.22) ** 3;
  const k = (s - 0.22) / 1.98;
  return 1 - k * k * (3 - 2 * k);
};

/** Fading almost out of existence and back: 1 → 0.2 → 1 over `length` seconds. */
const phaseAt = (s, length = 2.4) => {
  if (s < 0 || s > length) return 1;
  return 1 - 0.8 * Math.sin((s / length) * Math.PI) ** 2;
};

/**
 * Starts the apparition on `canvas`. Returns null when WebGL is unavailable.
 * The caller supplies the layout (see Hero.jsx) and forwards pointer input.
 */
export const createApparition = (canvas, data, { reduced = false } = {}) => {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    premultipliedAlpha: false,
    powerPreference: "high-performance",
  });
  if (!gl) return null;

  let dots;
  let noise;
  try {
    dots = program(gl, DOT_VERT, POINT_FRAG);
    noise = program(gl, STATIC_VERT, STATIC_FRAG);
  } catch (error) {
    console.error(error);
    return null;
  }
  let galaxy = null;
  try {
    galaxy = createGalaxy(gl, { compact: Math.min(window.innerWidth, window.innerHeight) < 600 });
  } catch (error) {
    console.error(error); // the rider still works without it
  }

  const { vertices, total } = buildVertices(data);
  const figureCount = data.count; // the dots come first in the buffer
  const dotBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, dotBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  const quadBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

  const aPos = gl.getAttribLocation(dots.p, "aPos");
  const aInfo = gl.getAttribLocation(dots.p, "aInfo");
  const aXY = gl.getAttribLocation(noise.p, "aXY");

  const state = {
    W: 1,
    H: 1,
    dpr: 1,
    layout: null,
    clock: 0,
    last: 0,
    running: false,
    frame: 0,
    turn: [0, 0],
    look: [0, 0],
    echoTurn: [0, 0],
    echoLook: [0, 0],
    pointer: { x: -1e4, y: -1e4, inside: false, movedAt: -1e9 },
    presence: 0,
    light: 0,
    lightOn: false,
    lightSince: 0,
    lightUntil: 0,
    nearSince: -1,
    burstTime: -1e9,
    glitchNext: rand(5, 8),
    glitchUntil: 0,
    phaseStart: -1e9,
    phaseNext: rand(14, 20),
    formedAt: -1,
    view: [0, 0],
    waveAt: -1e9,
  };

  // The black hole sits behind the rider's head; one unit is its shadow's radius.
  const holeFor = ({ cx, cy, scale }, W, H) => [
    cx + data.neck[0] * scale,
    cy - ((data.neck[1] + data.top) / 2 + 0.05) * scale,
    Math.min(scale * 0.6, W / 16, H / 9),
  ];

  const hits = (x, y) => {
    const { layout } = state;
    if (!layout) return false;
    const ux = (x - layout.cx) / layout.scale;
    const uy = (layout.cy - y) / layout.scale;
    return ux > data.left - 0.2 && ux < data.right + 0.2 && uy > data.bottom - 0.2 && uy < data.top + 0.3;
  };

  const draw = () => {
    const { W, H, dpr, layout } = state;
    if (!layout) return;
    const t = state.clock;
    const form = reduced ? 1 : Math.min(1, Math.max(0, (t - 0.3) / ASSEMBLE_S));

    const glitching = !reduced && t < state.glitchUntil;
    let glitch = [0, 0, 0];
    let flicker = reduced ? 1 : phaseAt(t - state.phaseStart);
    if (glitching) {
      const span = data.top - data.bottom;
      glitch = [layout.cy - (data.bottom + Math.random() * span) * layout.scale, rand(3, 26), rand(-0.3, 0.3) * layout.scale];
      flicker *= rand(0.45, 1);
    }
    // A bulb that sputters before it holds.
    let light = state.light;
    if (state.lightOn && t - state.lightSince < 0.5 && Math.random() < 0.45) light *= 0.15;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);

    // Static.
    gl.useProgram(noise.p);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.enableVertexAttribArray(aXY);
    gl.vertexAttribPointer(aXY, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(noise.uniforms.uTime, reduced ? 0 : t);
    gl.uniform1f(noise.uniforms.uAmount, reduced ? 0.04 : 0.04 + 0.3 * (1 - form) ** 2 + (glitching ? 0.12 : 0));
    gl.uniform1f(noise.uniforms.uGrain, Math.max(1, Math.round(dpr * 1.5)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(aXY);

    const dot = Math.min(Math.max(layout.scale * 0.016, 1.3), 2.6) * dpr;
    if (galaxy) {
      // Tilted toward us and rolled so the arms sweep down across the page.
      const base = layout.tall ? [0.55, 1.0, 36] : [0.42, 0.45, 42];
      galaxy.draw({
        W,
        H,
        hole: holeFor(layout, W, H),
        view: [base[0] + state.view[0], base[1] + state.view[1], base[2]],
        time: reduced ? 0 : t,
        open: reduced ? 1 : Math.min(1, Math.max(0, (t - ASSEMBLE_S) / 3.4)),
        stars: reduced ? 1 : Math.min(1, t / 1.6),
        wave: reduced ? 99 : t - state.waveAt,
        dot,
        pointer: [state.pointer.x, state.pointer.y, reduced ? 0 : state.presence],
        glitch,
        dim: layout.dim,
        navH: layout.navH,
      });
    }

    // Everything else, added together like light.
    gl.useProgram(dots.p);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.bindBuffer(gl.ARRAY_BUFFER, dotBuffer);
    gl.enableVertexAttribArray(aPos);
    gl.enableVertexAttribArray(aInfo);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, STRIDE * 4, 0);
    gl.vertexAttribPointer(aInfo, 4, gl.FLOAT, false, STRIDE * 4, 12);
    const u = dots.uniforms;
    gl.uniform2f(u.uRes, W, H);
    gl.uniform1f(u.uDpr, dpr);
    gl.uniform2f(u.uCenter, layout.cx, layout.cy);
    gl.uniform1f(u.uScale, layout.scale);
    gl.uniform1f(u.uTime, reduced ? 0 : t);
    gl.uniform3f(u.uNeck, ...data.neck);
    gl.uniform1f(u.uForm, form * 1.2);
    gl.uniform1f(u.uBurst, reduced ? 0 : burstAt(t - state.burstTime));
    gl.uniform3f(u.uPointer, state.pointer.x, state.pointer.y, reduced ? 0 : state.presence);
    gl.uniform4f(u.uBounds, data.left, data.right, data.bottom, data.top);
    gl.uniform1f(u.uDot, dot);
    gl.uniform1f(u.uLight, light);
    gl.uniform3f(u.uGlitch, ...glitch);
    gl.uniform4f(u.uKeep, layout.keepX, layout.keepFade, layout.maxY, layout.nameTop);

    // The faint double, a beat behind and a little apart.
    if (!reduced) {
      const drift = layout.scale * 0.06;
      gl.uniform1f(u.uEcho, 1);
      gl.uniform2f(u.uTurn, ...state.echoTurn);
      gl.uniform2f(u.uLook, ...state.echoLook);
      gl.uniform2f(u.uShift, Math.sin(t * 0.37) * drift + (glitching ? glitch[2] * 0.6 : 0), Math.cos(t * 0.29) * drift * 0.5);
      gl.uniform1f(u.uGain, 0.6 * 0.24);
      gl.uniform1f(u.uFlicker, 1);
      gl.drawArrays(gl.POINTS, 0, figureCount);
    }

    gl.uniform1f(u.uEcho, 0);
    gl.uniform2f(u.uTurn, ...state.turn);
    gl.uniform2f(u.uLook, ...state.look);
    gl.uniform2f(u.uShift, 0, 0);
    gl.uniform1f(u.uGain, 0.6);
    gl.uniform1f(u.uFlicker, flicker);
    gl.drawArrays(gl.POINTS, 0, total);
    gl.disableVertexAttribArray(aPos);
    gl.disableVertexAttribArray(aInfo);
  };

  const update = (dt) => {
    const { layout, pointer } = state;
    const t = state.clock;
    const active = pointer.inside && t - pointer.movedAt < 4;
    state.presence = approach(state.presence, active ? 1 : 0, 4, dt);

    if (t > 0.3 + ASSEMBLE_S && state.formedAt < 0) {
      state.formedAt = t;
      state.lightUntil = t + 1.8; // it wakes
    }

    // The scene sways toward the cursor; the rider's head turns to watch it.
    let turn;
    let look;
    if (active) {
      const nx = clamp1((pointer.x - layout.cx) / (state.W * 0.45));
      const ny = clamp1((layout.cy - pointer.y) / (state.H * 0.5));
      const headX = layout.cx + data.neck[0] * layout.scale;
      const headY = layout.cy - data.neck[1] * layout.scale;
      turn = [nx * 0.3, ny * 0.08];
      look = [clamp1((pointer.x - headX) / (state.W * 0.35)) * 0.6, clamp1((headY - pointer.y) / (state.H * 0.4)) * 0.45];
    } else {
      turn = [0.2 * Math.sin(t * 0.21) + 0.05 * Math.sin(t * 0.57), 0.04 * Math.sin(t * 0.27)];
      look = [0.3 * Math.sin(t * 0.33), 0.1 + 0.1 * Math.sin(t * 0.41)];
    }
    state.turn = state.turn.map((v, i) => approach(v, turn[i], 2.2, dt));
    state.look = state.look.map((v, i) => approach(v, look[i], 3, dt));
    state.echoTurn = state.echoTurn.map((v, i) => approach(v, state.turn[i], 0.9, dt));
    state.echoLook = state.echoLook.map((v, i) => approach(v, state.look[i], 0.9, dt));

    // The galaxy leans a little with the cursor, and breathes when left alone.
    const view = active
      ? [((layout.cy - pointer.y) / state.H) * 0.08, ((pointer.x - state.W / 2) / state.W) * 0.06]
      : [0.03 * Math.sin(t * 0.11), 0.02 * Math.sin(t * 0.07)];
    state.view = state.view.map((v, i) => approach(v, view[i], 1.2, dt));

    // Linger over it and the headlight comes on, and the eyes ignite.
    const near = active && hits(pointer.x, pointer.y);
    if (near && state.nearSince < 0) state.nearSince = t;
    if (!near) state.nearSince = -1;
    const on = (near && t - state.nearSince > 0.6) || t < state.lightUntil;
    if (on && !state.lightOn) state.lightSince = t;
    state.lightOn = on;
    state.light = approach(state.light, on ? 1 : 0, on ? 6 : 2, dt);

    if (state.formedAt >= 0 && t > state.glitchNext) {
      state.glitchUntil = t + rand(0.09, 0.24);
      state.glitchNext = t + rand(6, 12);
      if (Math.random() < 0.35) state.lightUntil = Math.max(state.lightUntil, t + 1.2);
    }
    if (state.formedAt >= 0 && t > state.phaseNext) {
      state.phaseStart = t;
      state.phaseNext = t + rand(16, 24);
    }
  };

  const tick = (now) => {
    if (!state.running) return;
    const dt = Math.min(0.05, (now - state.last) / 1000 || 0);
    state.last = now;
    state.clock += dt;
    update(dt);
    draw();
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
    scatter() {
      if (reduced) return;
      if (state.clock - state.burstTime > 1.2) {
        state.burstTime = state.clock;
        state.waveAt = state.clock;
      }
      state.lightUntil = state.clock + 2.6;
    },
    destroy() {
      stop();
      galaxy?.destroy();
      gl.deleteBuffer(dotBuffer);
      gl.deleteBuffer(quadBuffer);
      gl.deleteProgram(dots.p);
      gl.deleteProgram(noise.p);
    },
  };
};

/** A still drawing for browsers without WebGL. */
export const drawApparitionStill = (canvas, data, W, H, dpr, layout) => {
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#fff";
  const { points, count } = data;
  const size = Math.max(1, layout.scale * 0.014);
  for (let i = 0; i < count; i += 1) {
    const x = layout.cx + points[i * 5] * layout.scale;
    const y = layout.cy - points[i * 5 + 1] * layout.scale;
    if (x < layout.keepX || y > layout.maxY) continue;
    ctx.globalAlpha = 0.12 + 0.6 * points[i * 5 + 3];
    ctx.fillRect(x, y, size, size);
  }
  ctx.globalAlpha = 1;
};
