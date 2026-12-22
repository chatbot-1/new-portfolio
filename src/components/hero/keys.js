/**
 * The hero's keyboard: a keyboard floating beside the intro, and the keys
 * it types, which drop onto the name and pile up on its letters, solid
 * enough to grab and throw. It comes in three looks:
 *
 * - "backlit": black keys in a dark room, white light leaking from under
 *   every cap and shining through the legends.
 * - "glass": clear frosted caps over lit switches, their edges catching the
 *   light.
 * - "wire": a glowing hidden-line drawing of it, like a blueprint.
 *
 * In each, light moves: a slow wave drifts across the keys, every key typed
 * sends a ripple across the board, and keys glow as the cursor passes over.
 * The light blooms, drawn a second time at low resolution, blurred, and
 * laid over the picture.
 *
 * - After the name rises, the keyboard types it: A, T, U, L and return each
 *   press down, pop off and fall, landing on the letters. They slide off the
 *   slope of the A, balance on the l, and drop into the gaps.
 * - Type on a real keyboard and that key pops off the floating one, from its
 *   own place, and drops onto the pile while its cap grows back. Backspace
 *   takes the newest one away. Click a key on the keyboard to pop it.
 * - Grab a fallen key to drag it, and let go to throw it. Click one to press
 *   it; click the empty room and the keyboard types HELLO WORLD, a letter a
 *   click.
 *
 * Units are CSS px, the page's own: the physics runs in screen coordinates
 * (y down), and the camera is set so the plane z = 0, where fallen keys lie,
 * lands on the page pixel for pixel. The keyboard floats further back. The
 * name's letters are traced from the font and become the ground the keys
 * rest on (see Hero.jsx, which passes their boxes).
 */
import { program } from "./gl";
import { clamp } from "../../lib/canvas";

const ABOUT = "As you type, its keys pop off and fall onto the letters of the name below, where they pile up.";
export const KEY_STYLES = {
  keys: {
    style: "backlit",
    label: "Backlit",
    hint: "Type anything. Grab a key and throw it.",
    aria: `A black keyboard floating in the dark, white light leaking from under its keys. ${ABOUT}`,
  },
  "keys-glass": {
    style: "glass",
    label: "Glass",
    hint: "Type anything. Grab a key and throw it.",
    aria: `A keyboard of clear frosted keys over glowing switches. ${ABOUT}`,
  },
  "keys-wire": {
    style: "wire",
    label: "Wire",
    hint: "Type anything. Grab a key and throw it.",
    aria: `A keyboard drawn in glowing white lines, like a blueprint. ${ABOUT}`,
  },
};
const STYLE = { backlit: 0, glass: 1, wire: 2 };

const MAX_KEYS = 48;
const STEP = 1 / 240;
const ITERATIONS = 8;
const FIRST = ["A", "T", "U", "L", "return"];
const HELLO = "HELLOWORLD";
const PLATE = 0.2; // how far the caps sit above the keyboard's case
const REGROW = 1.3; // seconds before a popped cap grows back

// ── The keyboards: a 60% on wide screens, three rows of letters on phones ─
const WIDTH = {
  esc: 1, delete: 2, tab: 1.5, "\\": 1.5, caps: 1.75, return: 2.25, shift: 2.25,
  ctrl: 1.25, "⌥": 1.25, "⌘": 1.25, fn: 1.25, space: 6.25,
};
const chars = (s) => s.split("").map((label) => [label]);
const FULL = [
  [["esc"], ...chars("1234567890-="), ["delete"]],
  [["tab"], ...chars("QWERTYUIOP[]"), ["\\"]],
  [["caps"], ...chars("ASDFGHJKL;'"), ["return"]],
  [["shift"], ...chars("ZXCVBNM,./"), ["shift", 2.75]],
  [["ctrl"], ["⌥"], ["⌘"], ["space"], ["⌘"], ["⌥"], ["fn"], ["ctrl"]],
];
const COMPACT = [
  [...chars("QWERTYUIOP")],
  [[null, 0.5], ...chars("ASDFGHJKL")],
  [[null, 1], ...chars("ZXCVBNM"), ["return", 2]],
];
const WHITE = new Set(["A", "T", "U", "L", "esc", "return"]);
/** Keys that only press when typed: the page has its own use for them. */
const STAYS = new Set(["shift", "ctrl", "⌥", "⌘", "fn", "tab", "caps", "delete", "space"]);
const SHIFTED = {
  "!": "1", "@": "2", "#": "3", $: "4", "%": "5", "^": "6", "&": "7", "*": "8", "(": "9", ")": "0",
  _: "-", "+": "=", "{": "[", "}": "]", "|": "\\", ":": ";", '"': "'", "<": ",", ">": ".", "?": "/",
};
const legendOf = (label) => (label === "space" ? "" : label);

/** The key a press names, or null for keys that aren't on a keyboard. */
const labelOf = (event) => {
  const k = event.key;
  if (k === "Enter") return "return";
  if (k === "Escape") return "esc";
  if (k === "Shift") return "shift";
  if (k === "CapsLock") return "caps";
  if (k === "Control") return "ctrl";
  if (k === "Meta") return "⌘";
  if (k === "Alt") return "⌥";
  if (k === "Tab") return "tab";
  if (k === "Backspace") return "delete";
  if (k === " ") return "space";
  if (k.length === 1) return SHIFTED[k] || k.toUpperCase();
  return null;
};

/** Somewhere across the room for a key the keyboard doesn't have. */
const columnOf = (label) => {
  let h = 7;
  for (const ch of label) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return 0.15 + (h / 997) * 0.7;
};

// ── Shaders ─────────────────────────────────────────────────────────────
const VERT = `
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec2 aUv;
attribute float aTop;
uniform mat4 uProj;
uniform mat4 uView;
uniform mat4 uModel;
varying vec3 vPos;
varying vec3 vNormal;
varying vec3 vLocal;
varying vec2 vUv;
varying float vTop;
void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  vPos = w.xyz;
  vNormal = (uModel * vec4(aNormal, 0.0)).xyz;
  vLocal = aPos;
  vUv = aUv;
  vTop = aTop;
  gl_Position = uProj * uView * w;
}
`;

/**
 * Every surface, in each look. uPass 0 draws the picture; uPass 1 draws
 * only what gives off light, for the bloom.
 */
const FRAG = `
precision highp float;
uniform vec3 uCam;
uniform vec3 uLight;
uniform float uUnit;
uniform float uWhite;
uniform float uLevel; // how lit this key is
uniform float uFade;
uniform float uPass;
uniform float uStyle; // 0 backlit, 1 glass, 2 wire
uniform float uKind;  // 0 cap, 1 case, 2 switch, 3 line
uniform vec4 uCell;
uniform sampler2D uAtlas;
varying vec3 vPos;
varying vec3 vNormal;
varying vec3 vLocal;
varying vec2 vUv;
varying float vTop;

/** A dark studio around the keys: a soft box above, strips either side. */
float studio(vec3 r) {
  float c = 0.03 * max(r.z, 0.0);
  c += 2.6 * smoothstep(0.3, 0.85, r.y) * smoothstep(-0.3, 0.5, r.z);
  c += 2.0 * smoothstep(0.55, 0.92, -r.x) * smoothstep(0.75, 0.15, abs(r.y));
  c += 1.1 * smoothstep(0.65, 0.95, r.x) * smoothstep(0.6, 0.1, abs(r.y));
  c += 0.45 * smoothstep(0.45, 0.9, -r.y) * smoothstep(-0.3, 0.4, r.z);
  return c;
}

void main() {
  float lit = uLevel;
  if (uKind > 2.5) {
    // A line of the wire drawing.
    float line = uPass > 0.5 ? 0.1 + 0.95 * lit + 0.3 * uWhite : 0.26 + 1.0 * lit + 0.5 * uWhite;
    gl_FragColor = vec4(vec3(line * uFade), 1.0);
    return;
  }

  vec3 n = normalize(vNormal);
  vec3 v = normalize(uCam - vPos);
  // Through glass the inside of a cap shows too: light it, more faintly, as if it faced you.
  float inside = 1.0;
  if (uStyle > 0.5 && uStyle < 1.5 && dot(n, v) < 0.0) {
    n = -n;
    inside = 0.45;
  }
  float legend = 0.0;
  if (vTop > 0.5 && vUv.x > 0.0 && vUv.x < 1.0 && vUv.y > 0.0 && vUv.y < 1.0) {
    legend = texture2D(uAtlas, uCell.xy + vUv * uCell.zw).a;
  }
  float edge = pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 l = uLight - vPos;
  float dist = length(l);
  l /= dist;
  float att = 1.0 / (1.0 + dist * dist / (uUnit * uUnit * 40.0));
  float ndl = max(dot(n, l), 0.0);
  float spec = pow(max(dot(n, normalize(l + v)), 0.0), 60.0) * att;
  float env = studio(reflect(-v, n));
  float hemi = 0.55 + 0.45 * n.y;
  float foot = 1.0 - smoothstep(0.0, 0.1, vLocal.z); // the very bottom of a cap
  float rise = smoothstep(0.0, 0.44, vLocal.z);

  float c;
  float glow = 0.0;
  float alpha = 1.0;
  if (uKind > 1.5) {
    // A switch, lit from inside: dark in the backlit board, pale under glass.
    float pale = step(0.5, uStyle) * (1.0 - step(1.5, uStyle));
    c = mix(0.1, 0.05, pale) * (0.35 * hemi + ndl * att) + spec * 0.3;
    glow = lit * mix(0.3, 0.6, pale) * (1.0 - step(1.5, uStyle));
    c += glow;
  } else if (uKind > 0.5) {
    // The case: black anodised metal.
    c = 0.014 * hemi + env * (0.022 + 0.978 * edge) * 0.4 + spec * 0.25;
    if (uStyle > 1.5) c *= 0.12;
    else if (uStyle > 0.5) c *= 0.45;
  } else if (uStyle < 0.5) {
    // A backlit cap: dark plastic, light leaking at its foot and through its legend.
    float albedo = mix(mix(0.016, 0.7, uWhite), mix(0.9, 0.05, uWhite), legend);
    c = albedo * (0.06 * hemi + 1.0 * ndl * att) + 0.35 * spec + env * (0.03 + 0.97 * edge) * 0.4;
    float leak = lit * foot * 1.4;
    float shine = legend * (1.0 - uWhite) * (0.3 + 1.6 * lit);
    float milk = uWhite * lit * 0.25 * (1.0 - 0.6 * rise);
    glow = leak + shine + milk;
    c += glow;
  } else if (uStyle < 1.5) {
    // A glass cap: clear and frosted, bright at its edges, lit from below.
    float frost = 0.035 * lit * (1.0 - 0.6 * rise) * mix(1.0, 1.6, uWhite);
    float ink = legend * (0.9 + 0.8 * lit);
    float rim = pow(1.0 - max(dot(n, v), 0.0), 2.5); // wider than edge: the glass's outline
    c = (env * edge * 0.9 + rim * (0.05 + 0.25 * lit) + spec * 0.9 + frost + ink) * inside;
    alpha = clamp(0.04 + 0.3 * rim + 0.5 * edge + 0.25 * uWhite + legend * 0.9, 0.0, 1.0) * inside;
    glow = ((0.25 * edge + 0.1 * rim + 0.8 * legend) * (0.1 + lit) + frost * 0.3) * inside;
  } else {
    // Wire: the faces almost black, so only the lines and the legends show.
    c = 0.012 + edge * 0.025 + legend * (0.45 + 1.1 * lit) + uWhite * 0.03;
    glow = legend * (0.25 + lit);
  }

  if (uPass > 0.5) {
    gl_FragColor = vec4(vec3(glow * uFade), 1.0);
    return;
  }
  c = 1.0 - exp(-c * 1.2);
  // Glass is laid over what's behind it, and faint layers would add up to
  // grey after the curve, so it stays nearer linear.
  c = pow(c, alpha < 1.0 ? 0.85 : 0.4545);
  gl_FragColor = vec4(vec3(c * uFade), alpha * uFade);
}
`;

/** The light under a key, spilling out from its edges onto the plate. */
const GLOW_VERT = `
attribute vec2 aCorner;
uniform mat4 uProj;
uniform mat4 uView;
uniform mat4 uModel;
uniform vec2 uHalf;
uniform float uSpread;
varying vec2 vP;
void main() {
  vec2 p = aCorner * (uHalf + uSpread);
  vP = p;
  gl_Position = uProj * uView * uModel * vec4(p, 0.025, 1.0);
}
`;

const GLOW_FRAG = `
precision highp float; // as in the vertex shader, which shares uHalf and uSpread
uniform vec2 uHalf;
uniform float uSpread;
uniform float uLevel;
uniform float uSoft;
uniform float uFade;
varying vec2 vP;
void main() {
  vec2 q = abs(vP) - (uHalf - 0.1);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.1;
  float a = uLevel * exp(-max(d, 0.0) * uSoft) * smoothstep(uSpread, uSpread * 0.55, d);
  gl_FragColor = vec4(vec3(a * uFade), 1.0);
}
`;

const POST_VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

/** One direction of a gaussian blur, nine taps folded into five. */
const BLUR_FRAG = `
precision mediump float;
uniform sampler2D uTex;
uniform vec2 uStep;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(uTex, vUv).rgb * 0.227027;
  c += (texture2D(uTex, vUv + uStep * 1.384615).rgb + texture2D(uTex, vUv - uStep * 1.384615).rgb) * 0.316216;
  c += (texture2D(uTex, vUv + uStep * 3.230769).rgb + texture2D(uTex, vUv - uStep * 3.230769).rgb) * 0.070270;
  gl_FragColor = vec4(c, 1.0);
}
`;

/** The bloom laid over the picture: a tight halo and a wide one. */
const BLOOM_FRAG = `
precision mediump float;
uniform sampler2D uNear;
uniform sampler2D uFar;
uniform float uStrength;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(uNear, vUv).rgb * 0.6 + texture2D(uFar, vUv).rgb * 0.9;
  gl_FragColor = vec4(c * uStrength, 1.0);
}
`;

// ── Matrices, column-major ──────────────────────────────────────────────
const mat = () => new Float32Array(16);
const identity = () => {
  const m = mat();
  m[0] = 1;
  m[5] = 1;
  m[10] = 1;
  m[15] = 1;
  return m;
};
const multiply = (a, b) => {
  const out = mat();
  for (let c = 0; c < 4; c += 1) {
    for (let r = 0; r < 4; r += 1) {
      out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
  return out;
};
const translation = (x, y, z) => {
  const m = identity();
  m[12] = x;
  m[13] = y;
  m[14] = z;
  return m;
};
const scaling = (s) => {
  const m = mat();
  m[0] = s;
  m[5] = s;
  m[10] = s;
  m[15] = 1;
  return m;
};
const rotX = (a) => {
  const m = identity();
  m[5] = Math.cos(a);
  m[6] = Math.sin(a);
  m[9] = -Math.sin(a);
  m[10] = Math.cos(a);
  return m;
};
const rotY = (a) => {
  const m = identity();
  m[0] = Math.cos(a);
  m[2] = -Math.sin(a);
  m[8] = Math.sin(a);
  m[10] = Math.cos(a);
  return m;
};
const rotZ = (a) => {
  const m = identity();
  m[0] = Math.cos(a);
  m[1] = Math.sin(a);
  m[4] = -Math.sin(a);
  m[5] = Math.cos(a);
  return m;
};
const apply = (m, [x, y, z]) => [
  m[0] * x + m[4] * y + m[8] * z + m[12],
  m[1] * x + m[5] * y + m[9] * z + m[13],
  m[2] * x + m[6] * y + m[10] * z + m[14],
];
const perspective = (fovY, aspect, near, far) => {
  const f = 1 / Math.tan(fovY / 2);
  const m = mat();
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) / (near - far);
  m[11] = -1;
  m[14] = (2 * far * near) / (near - far);
  return m;
};
/** Translate, then turn by angle around a unit axis, then spin about z, then scale. */
const placeMatrix = (x, y, z, axis, angle, spin, size) => {
  const [kx, ky, kz] = axis;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const t = 1 - c;
  const tilt = [
    t * kx * kx + c, t * kx * ky + s * kz, t * kx * kz - s * ky,
    t * kx * ky - s * kz, t * ky * ky + c, t * ky * kz + s * kx,
    t * kx * kz + s * ky, t * ky * kz - s * kx, t * kz * kz + c,
  ];
  const cz = Math.cos(spin);
  const sz = Math.sin(spin);
  const m = mat();
  for (let r = 0; r < 3; r += 1) {
    m[r] = (tilt[r] * cz + tilt[3 + r] * sz) * size;
    m[4 + r] = (-tilt[r] * sz + tilt[3 + r] * cz) * size;
    m[8 + r] = tilt[6 + r] * size;
  }
  m[12] = x;
  m[13] = y;
  m[14] = z;
  m[15] = 1;
  return m;
};
/** Partway from pose A to pose B: turn, size and place, each eased on its own. */
const blend = (A, B, t) => {
  const col = (M, i) => [M[i * 4], M[i * 4 + 1], M[i * 4 + 2]];
  const len = (v) => Math.hypot(v[0], v[1], v[2]) || 1;
  const unit = (v) => v.map((x) => x / len(v));
  const mix = (a, b) => a.map((x, i) => x + (b[i] - x) * t);
  const x = unit(mix(unit(col(A, 0)), unit(col(B, 0))));
  let y = mix(unit(col(A, 1)), unit(col(B, 1)));
  const d = x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
  y = unit([y[0] - x[0] * d, y[1] - x[1] * d, y[2] - x[2] * d]);
  const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  const size = len(col(A, 0)) + (len(col(B, 0)) - len(col(A, 0))) * t;
  const p = mix(col(A, 3), col(B, 3));
  const m = mat();
  m.set([...x.map((v) => v * size), 0, ...y.map((v) => v * size), 0, ...z.map((v) => v * size), 0, ...p, 1]);
  return m;
};

// ── Meshes: keycaps, the case and the switches, as rounded lofts ─────────
/** A rounded rectangle, counter-clockwise from +x, with points close to each corner on the straight runs. */
const ring = (hx, hy, r, z, M) => {
  const pts = [];
  const corners = [[hx - r, hy - r], [-hx + r, hy - r], [-hx + r, -hy + r], [hx - r, -hy + r]];
  for (let c = 0; c < 4; c += 1) {
    const [ox, oy] = corners[c];
    for (let j = 0; j <= M; j += 1) {
      const a = (c + j / M) * (Math.PI / 2);
      pts.push([ox + r * Math.cos(a), oy + r * Math.sin(a), z]);
    }
    const [nx, ny] = corners[(c + 1) % 4];
    const end = (c + 1) * (Math.PI / 2);
    const ex = ox + r * Math.cos(end);
    const ey = oy + r * Math.sin(end);
    const sx = nx + r * Math.cos(end);
    const sy = ny + r * Math.sin(end);
    for (const f of [0.04, 0.96]) pts.push([ex + (sx - ex) * f, ey + (sy - ey) * f, z]);
  }
  return pts;
};


const CORNER_STEPS = 7;

/**
 * Rings of a rounded rectangle, each inset and raised from the last, closed
 * at the middle. `legend` is the side of the square a legend fills on the
 * rings marked top, or 0 for none.
 */
const loft = (hx, hy, profile, radiusAt, centreZ, legend) => {
  const M = CORNER_STEPS;
  const pos = [];
  const top = [];
  for (const { i, z, top: isTop } of profile) {
    for (const p of ring(hx - i, hy - i, radiusAt(i), z, M)) {
      pos.push(p);
      top.push(Boolean(isTop));
    }
  }
  const n = pos.length / profile.length;
  const centre = pos.length;
  pos.push([0, 0, centreZ]);
  top.push(true);

  const tris = [];
  for (let k = 0; k < profile.length - 1; k += 1) {
    for (let j = 0; j < n; j += 1) {
      const a = k * n + j;
      const b = k * n + ((j + 1) % n);
      const c = (k + 1) * n + ((j + 1) % n);
      const d = (k + 1) * n + j;
      tris.push(a, b, c, a, c, d);
    }
  }
  const last = (profile.length - 1) * n;
  for (let j = 0; j < n; j += 1) tris.push(last + j, last + ((j + 1) % n), centre);

  // Smooth normals, weighted by area.
  const normals = pos.map(() => [0, 0, 0]);
  for (let t = 0; t < tris.length; t += 3) {
    const [a, b, c] = [pos[tris[t]], pos[tris[t + 1]], pos[tris[t + 2]]];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (let k = 0; k < 3; k += 1) {
      const nn = normals[tris[t + k]];
      nn[0] += f[0];
      nn[1] += f[1];
      nn[2] += f[2];
    }
  }
  const data = new Float32Array(pos.length * 9);
  pos.forEach((p, i) => {
    const nn = normals[i];
    const l = Math.hypot(nn[0], nn[1], nn[2]) || 1;
    data.set([p[0], p[1], p[2], nn[0] / l, nn[1] / l, nn[2] / l], i * 9);
    if (legend && top[i]) data.set([p[0] / legend + 0.5, p[1] / legend + 0.5, 1], i * 9 + 6);
    else data.set([-1, -1, 0], i * 9 + 6);
  });
  return { data, index: new Uint16Array(tris), n };
};

/** Lines for the wire drawing: whole rings, and the corners running between two of them. */
const wires = (n, rings, [from, to]) => {
  const idx = [];
  for (const k of rings) for (let j = 0; j < n; j += 1) idx.push(k * n + j, k * n + ((j + 1) % n));
  for (let c = 0; c < 4; c += 1) {
    const j = c * (CORNER_STEPS + 3) + Math.round(CORNER_STEPS / 2);
    for (let k = from; k < to; k += 1) idx.push(k * n + j, (k + 1) * n + j);
  }
  return new Uint16Array(idx);
};

/** A keycap `wide` units across and one deep, its base on z = 0, one unit = one key. */
const keycap = (wide) => {
  const hx = wide / 2 - 0.035;
  const hy = 0.5 - 0.035;
  const H = 0.44;
  const dish = 0.026;
  // Insets from the base outline, and heights: the skirt, then the fillet.
  const side = [[0, 0], [0.028, 0.1], [0.057, 0.2], [0.085, 0.29], [0.106, 0.36], [0.118, 0.394], [0.133, 0.418], [0.152, 0.433], [0.175, 0.44]];
  const edge = 0.175;
  const inner = hy - 0.012;
  const profile = side.map(([i, z], k) => ({ i, z, top: k === side.length - 1 }));
  for (const f of [0.2, 0.42, 0.64, 0.84, 1]) {
    profile.push({ i: edge + (inner - edge) * f, z: H - dish * (1 - (1 - f) ** 2), top: true });
  }
  const radiusAt = (i) => Math.max(0.0008, Math.min(0.07 + i * 0.42, hy - i - 0.0004, hx - i - 0.0004));
  const mesh = loft(hx, hy, profile, radiusAt, H - dish, 2 * (hy - edge));
  mesh.lines = wires(mesh.n, [0, 4, 8, 10], [0, 8]);
  return mesh;
};

/** A flat slab with softened top edges, its top on z = 0 and `deep` below it. */
const slab = (hx, hy, deep, round) => {
  const inner = Math.min(hx, hy) - 0.01;
  const profile = [
    { i: 0, z: -deep },
    { i: 0, z: -Math.min(deep * 0.5, 0.08) },
    { i: 0.008, z: -0.026 },
    { i: 0.024, z: -0.008 },
    { i: 0.046, z: 0 },
    ...[0.3, 0.6, 0.85, 1].map((f) => ({ i: 0.046 + (inner - 0.046) * f, z: 0 })),
  ];
  const radiusAt = (i) => Math.max(0.0008, Math.min(round, hy - i - 0.0004, hx - i - 0.0004));
  const mesh = loft(hx, hy, profile, radiusAt, 0, 0);
  mesh.lines = wires(mesh.n, [0, 1, 4], [0, 4]);
  return mesh;
};

// ── Convex shapes and contacts ──────────────────────────────────────────
const dot2 = (a, b) => a[0] * b[0] + a[1] * b[1];

/** Outward normals of a convex polygon, whichever way it winds. */
const withNormals = (verts) => {
  const cx = verts.reduce((s, v) => s + v[0], 0) / verts.length;
  const cy = verts.reduce((s, v) => s + v[1], 0) / verts.length;
  const normals = verts.map((v, i) => {
    const w = verts[(i + 1) % verts.length];
    const ex = w[0] - v[0];
    const ey = w[1] - v[1];
    const l = Math.hypot(ex, ey) || 1;
    let nx = ey / l;
    let ny = -ex / l;
    if (nx * ((v[0] + w[0]) / 2 - cx) + ny * ((v[1] + w[1]) / 2 - cy) < 0) {
      nx = -nx;
      ny = -ny;
    }
    return [nx, ny];
  });
  const xs = verts.map((v) => v[0]);
  const ys = verts.map((v) => v[1]);
  return { v: verts, n: normals, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
};

const maxSeparation = (A, B) => {
  let best = -Infinity;
  let edge = 0;
  for (let i = 0; i < A.v.length; i += 1) {
    const nn = A.n[i];
    const v = A.v[i];
    let min = Infinity;
    for (const p of B.v) {
      const d = nn[0] * (p[0] - v[0]) + nn[1] * (p[1] - v[1]);
      if (d < min) min = d;
    }
    if (min > best) {
      best = min;
      edge = i;
    }
  }
  return [best, edge];
};

/** Keeps the part of segment pts where dot(m, p) <= o. */
const clipSegment = (pts, m, o, id) => {
  const d0 = dot2(m, pts[0].p) - o;
  const d1 = dot2(m, pts[1].p) - o;
  const out = [];
  if (d0 <= 0) out.push(pts[0]);
  if (d1 <= 0) out.push(pts[1]);
  if (d0 * d1 < 0) {
    const t = d0 / (d0 - d1);
    out.push({ p: [pts[0].p[0] + (pts[1].p[0] - pts[0].p[0]) * t, pts[0].p[1] + (pts[1].p[1] - pts[0].p[1]) * t], id });
  }
  return out;
};

/** Contact points between two convex polygons, the normal pointing from A to B. */
const collide = (A, B, margin) => {
  const [sa, ea] = maxSeparation(A, B);
  if (sa > margin) return null;
  const [sb, eb] = maxSeparation(B, A);
  if (sb > margin) return null;
  const flip = sb > sa + margin * 0.1;
  const ref = flip ? B : A;
  const inc = flip ? A : B;
  const re = flip ? eb : ea;
  const nn = ref.n[re];
  let ie = 0;
  let least = Infinity;
  for (let i = 0; i < inc.n.length; i += 1) {
    const d = dot2(inc.n[i], nn);
    if (d < least) {
      least = d;
      ie = i;
    }
  }
  const r1 = ref.v[re];
  const r2 = ref.v[(re + 1) % ref.v.length];
  const tl = Math.hypot(r2[0] - r1[0], r2[1] - r1[1]) || 1;
  const t = [(r2[0] - r1[0]) / tl, (r2[1] - r1[1]) / tl];
  let pts = [
    { p: inc.v[ie], id: ie * 2 },
    { p: inc.v[(ie + 1) % inc.v.length], id: ie * 2 + 1 },
  ];
  pts = clipSegment(pts, [-t[0], -t[1]], -dot2(t, r1), 100 + re);
  if (pts.length < 2) return null;
  pts = clipSegment(pts, t, dot2(t, r2), 200 + re);
  if (pts.length < 2) return null;
  const normal = flip ? [-nn[0], -nn[1]] : nn;
  const points = [];
  for (const { p, id } of pts) {
    const sep = nn[0] * (p[0] - r1[0]) + nn[1] * (p[1] - r1[1]);
    if (sep <= margin) points.push({ p, sep, id: `${flip ? 1 : 0}.${re}.${ie}.${id}` });
  }
  return points.length ? { normal, points } : null;
};

/** The convex hull of points (monotone chain), thinned to at most `most` corners. */
const hullOf = (points, most) => {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper = [];
  for (let i = p.length - 1; i >= 0; i -= 1) {
    const q = p[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  const hull = lower.slice(0, -1).concat(upper.slice(0, -1));
  // Drop the corners that matter least until few enough remain.
  while (hull.length > most) {
    let at = 0;
    let least = Infinity;
    for (let i = 0; i < hull.length; i += 1) {
      const a = hull[(i - 1 + hull.length) % hull.length];
      const b = hull[(i + 1) % hull.length];
      const area = Math.abs(cross(a, hull[i], b));
      if (area < least) {
        least = area;
        at = i;
      }
    }
    hull.splice(at, 1);
  }
  return hull;
};

/**
 * Traces each letter of the name from the font into a convex outline, in
 * the hero's coordinates, and finds the baseline of its first line.
 */
const traceName = (letters, font) => {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const spec = `${font.weight} ${font.size}px ${font.family}`;
  const hulls = [];
  let baseline = null;
  const firstTop = Math.min(...letters.map((l) => l.top));
  for (const letter of letters) {
    const pad = Math.ceil(font.size * 0.25);
    const w = Math.ceil(letter.width + pad * 2 + font.size * 0.1);
    const h = Math.ceil(letter.height + pad * 2);
    canvas.width = w;
    canvas.height = h;
    ctx.font = spec;
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#000";
    const m = ctx.measureText(letter.char);
    const ascent = m.fontBoundingBoxAscent ?? font.size * 0.92;
    const descent = m.fontBoundingBoxDescent ?? font.size * 0.24;
    // Where CSS puts the baseline in a line box of this height.
    const base = (letter.height - ascent - descent) / 2 + ascent;
    ctx.fillText(letter.char, pad, pad + base);
    const pixels = ctx.getImageData(0, 0, w, h).data;
    const points = [];
    const step = Math.max(1, Math.round(h / 180));
    for (let y = 0; y < h; y += step) {
      let lo = -1;
      let hi = -1;
      for (let x = 0; x < w; x += 1) {
        if (pixels[(y * w + x) * 4 + 3] > 110) {
          if (lo < 0) lo = x;
          hi = x;
        }
      }
      if (lo >= 0) points.push([lo, y], [hi + 1, y]);
    }
    if (Math.abs(letter.top - firstTop) < 2) {
      const b = letter.top + base;
      baseline = baseline === null ? b : Math.max(baseline, b);
    }
    if (points.length < 6) continue;
    const hull = hullOf(points, 16).map(([x, y]) => [x - pad + letter.left, y - pad + letter.top]);
    hulls.push(withNormals(hull));
  }
  return { hulls, baseline };
};

/**
 * Starts the keys on a canvas, in one of the looks of KEY_STYLES. Returns
 * null without WebGL. The caller supplies the layout, with the name's letter
 * boxes and font, and forwards pointer input: pointer() for moves, grab()
 * and release() around a drag, explode() for a click; cursor() says which
 * cursor to show.
 */
export const createKeys = (canvas, { reduced = false, style = "backlit" } = {}) => {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: true,
    depth: true,
    powerPreference: "high-performance",
  });
  if (!gl) return null;

  let prog;
  let glowProg;
  let blurProg;
  let bloomProg;
  try {
    prog = program(gl, VERT, FRAG);
    glowProg = program(gl, GLOW_VERT, GLOW_FRAG);
    blurProg = program(gl, POST_VERT, BLUR_FRAG);
    bloomProg = program(gl, POST_VERT, BLOOM_FRAG);
  } catch (error) {
    console.warn(error);
    return null;
  }
  const u = prog.uniforms;
  const look = STYLE[style] ?? 0;
  let dead = false; // set by destroy(), for callbacks that arrive after it
  const attrs = ["aPos", "aNormal", "aUv", "aTop"].map((name) => gl.getAttribLocation(prog.p, name));

  const buffer = (values) => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(values), gl.STATIC_DRAW);
    return b;
  };
  const square = buffer([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]);
  const screen = buffer([-1, -1, 3, -1, -1, 3]);

  // Meshes, each made once, with the lines of their wire drawing.
  const meshes = new Map();
  const meshFor = (name, build) => {
    if (!meshes.has(name)) {
      const { data, index, lines } = build();
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      const ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
      const lbo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, lbo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, lines, gl.STATIC_DRAW);
      meshes.set(name, { vbo, ibo, lbo, count: index.length, lineCount: lines.length });
    }
    return meshes.get(name);
  };

  // Where the bloom is drawn: the glow at half size, then blurred at a quarter.
  const target = (w, h, depth) => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    let rb = null;
    if (depth) {
      rb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    }
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fb, rb, w, h, ok };
  };
  let targets = null;
  const freeTargets = () => {
    if (!targets) return;
    for (const t of Object.values(targets)) {
      gl.deleteTexture(t.tex);
      gl.deleteFramebuffer(t.fb);
      if (t.rb) gl.deleteRenderbuffer(t.rb);
    }
    targets = null;
  };
  const fitTargets = () => {
    freeTargets();
    const w = Math.max(2, Math.round(gl.drawingBufferWidth / 2));
    const h = Math.max(2, Math.round(gl.drawingBufferHeight / 2));
    targets = {
      glow: target(w, h, true),
      soft: target(w, h, false),
      wideA: target(Math.max(1, w >> 1), Math.max(1, h >> 1), false),
      wideB: target(Math.max(1, w >> 1), Math.max(1, h >> 1), false),
    };
  };
  const capMesh = (wide) => meshFor(`cap ${wide}`, () => keycap(wide));

  // ── Legends, drawn into one texture ────────────────────────────────────
  const CELL = 128;
  const PER_X = 16;
  const PER_Y = 8;
  const atlas = document.createElement("canvas");
  atlas.width = CELL * PER_X;
  atlas.height = CELL * PER_Y;
  const actx = atlas.getContext("2d");
  const texture = gl.createTexture();
  const cells = new Map();
  let dirty = false;
  const drawCell = (label, i) => {
    const x = (i % PER_X) * CELL;
    const y = Math.floor(i / PER_X) * CELL;
    actx.clearRect(x, y, CELL, CELL);
    const word = [...label].length > 1;
    actx.font = `600 ${Math.round(CELL * (word ? 0.2 : 0.46))}px "Funnel Sans", system-ui, sans-serif`;
    actx.fillStyle = "#fff";
    actx.textAlign = "center";
    actx.textBaseline = "middle";
    actx.fillText(label, x + CELL / 2, y + CELL / 2 + CELL * 0.02);
  };
  const upload = () => {
    dirty = false;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  const cellFor = (label) => {
    if (!cells.has(label)) {
      const i = cells.size % (PER_X * PER_Y);
      drawCell(label, i);
      cells.set(label, i);
      dirty = true;
    }
    const i = cells.get(label);
    return [(i % PER_X) / PER_X, 1 - (Math.floor(i / PER_X) + 1) / PER_Y, 1 / PER_X, 1 / PER_Y];
  };
  // Once the site's fonts arrive, redraw the legends in them.
  document.fonts?.ready.then(() => {
    if (dead) return;
    for (const [label, i] of cells) drawCell(label, i);
    dirty = cells.size > 0;
  });

  // ── The world ──────────────────────────────────────────────────────────
  let W = 1;
  let H = 1;
  let dpr = 1;
  let unit = 56; // one fallen key, in CSS px
  let room = [0, 1]; // where keys the keyboard lacks fall, across
  let statics = [];
  let layoutNow = null;
  const bodies = [];
  const memory = new Map(); // contact impulses kept between steps
  let nextId = 1;

  const s = {
    t: 0,
    cursor: null,
    press: null,
    drag: null,
    light: [0, 0, 0],
    dropped: 0, // how many of the first keys the keyboard has typed
    hello: 0,
    pending: [], // keys pressed, about to pop off
    ripples: [], // light running out across the keyboard from a key
    swept: false,
  };

  // The floating keyboard: its keys, and where and how it hangs.
  const board = {
    rows: null,
    keys: [],
    wide: 15,
    px: 40, // CSS px per key at its middle
    sx: 0,
    sy: 0,
    pitch: -0.8,
    yaw: -0.25,
    roll: 0.045,
    par: [0, 0],
    matrix: identity(),
    fade: 0,
    hover: null,
    hidden: false,
  };

  const buildBoard = (rows) => {
    if (board.rows === rows) return;
    board.rows = rows;
    board.keys = [];
    const width = (label, w) => w ?? WIDTH[label] ?? 1;
    board.wide = Math.max(...rows.map((row) => row.reduce((sum, [label, w]) => sum + width(label, w), 0)));
    rows.forEach((row, r) => {
      let x = -board.wide / 2;
      for (const [label, w0] of row) {
        const w = width(label, w0);
        if (label) {
          board.keys.push({
            label,
            wide: w,
            cx: x + w / 2,
            cy: (rows.length - 1) / 2 - r,
            white: WHITE.has(label) ? 1 : 0,
            press: 0,
            lift: 0,
            gone: false,
            back: 0,
            scale: 1,
            level: 0,
            cell: cellFor(legendOf(label)),
            quad: null,
          });
        }
        x += w;
      }
    });
  };

  const shapeOf = (b) => {
    const c = Math.cos(b.a);
    const sn = Math.sin(b.a);
    const corner = (lx, ly) => [b.x + c * lx - sn * ly, b.y + sn * lx + c * ly];
    const v = [corner(b.hw, b.hh), corner(-b.hw, b.hh), corner(-b.hw, -b.hh), corner(b.hw, -b.hh)];
    const n = [[-sn, c], [-c, -sn], [sn, -c], [c, sn]];
    const ex = Math.abs(c) * b.hw + Math.abs(sn) * b.hh;
    const ey = Math.abs(sn) * b.hw + Math.abs(c) * b.hh;
    b.shape = { v, n, box: [b.x - ex, b.y - ey, b.x + ex, b.y + ey] };
  };

  const overlaps = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];

  /** Whether a key of these half-sizes at x, y would sit inside anything. */
  const blocked = (x, y, hw, hh) => {
    const box = [x - hw, y - hh, x + hw, y + hh];
    const probe = withNormals([[x + hw, y + hh], [x - hw, y + hh], [x - hw, y - hh], [x + hw, y - hh]]);
    for (const b of bodies) if (!b.dying && overlaps(box, b.shape.box) && collide(probe, b.shape, -1)) return true;
    for (const st of statics) if (overlaps(box, st.box) && collide(probe, st, -1)) return true;
    return false;
  };

  const spawn = (label, x, y, { pop = false, vx, vy = 0, white = WHITE.has(label), wide, free = false } = {}) => {
    const live = bodies.filter((b) => !b.dying);
    if (live.length >= MAX_KEYS) live[0].dying = true;
    const w = wide ?? WIDTH[label] ?? 1;
    const hw = (w * unit) / 2 - unit * 0.035;
    const hh = unit / 2 - unit * 0.035;
    x = clamp(x, hw + 2, W - hw - 2);
    // Never inside another key or a letter: lift it until it's clear.
    if (!free) for (let i = 0; i < 40 && blocked(x, y, hw * 1.1, hh * 1.1); i += 1) y -= unit * 0.5;
    const b = {
      id: nextId,
      label,
      wide: w,
      white: white ? 1 : 0,
      x,
      y,
      a: (Math.random() - 0.5) * 0.24,
      vx: vx ?? (Math.random() - 0.5) * unit * 0.6,
      vy,
      w: (Math.random() - 0.5) * 0.9,
      hw,
      hh,
      m: w,
      im: 1 / w,
      ii: 12 / (w * ((2 * hw) ** 2 + (2 * hh) ** 2)),
      cell: cellFor(legendOf(label)),
      scale: pop ? 0.25 : 1,
      lift: 0,
      press: 0,
      level: 0,
      tilt: [0, 0],
      dying: false,
      from: null, // the pose it left the keyboard in, while it flies clear
    };
    nextId += 1;
    shapeOf(b);
    bodies.push(b);
    return b;
  };

  /** Drops a key the keyboard doesn't have from above the room. */
  const typeKey = (label, white) => {
    const x = room[0] + columnOf(label) * (room[1] - room[0]) + (Math.random() - 0.5) * unit * 0.3;
    spawn(label, x, -unit * 1.2, { vy: unit * 4, white });
  };

  /** Rebuilds the ground: the letters of the name, the line under them, the sides. */
  const buildGround = (layout) => {
    const deep = 4000;
    let floor = layout.nameTop + (layout.nameBottom - layout.nameTop) * 0.7;
    let hulls = [];
    const font = layout.nameFont;
    if (layout.letters?.length && font) {
      const spec = `${font.weight} ${font.size}px ${font.family}`;
      if (document.fonts && !document.fonts.check(spec)) {
        document.fonts.ready.then(() => !dead && layoutNow === layout && buildGround(layout));
      }
      const traced = traceName(layout.letters, font);
      hulls = traced.hulls;
      if (traced.baseline !== null) floor = traced.baseline;
    }
    const box = (l, t, r, b) => withNormals([[r, b], [l, b], [l, t], [r, t]]);
    statics = [
      box(-deep, floor, W + deep, floor + deep),
      box(-deep, -deep * 2, 0, floor + deep),
      box(W, -deep * 2, W + deep, floor + deep),
      ...hulls,
    ];
  };


  // ── Physics ─────────────────────────────────────────────────────────────
  const solve = (dt) => {
    const g = unit * 38;
    const margin = unit * 0.02;
    const slop = unit * 0.01;
    const maxPush = unit * 5;

    for (const b of bodies) shapeOf(b);

    // Contacts, with last step's impulses carried over to settle stacks.
    const manifolds = [];
    const seen = new Map();
    const pairUp = (A, B, key) => {
      const hit = collide(A.shape || A, B.shape || B, margin);
      if (!hit) return;
      const old = memory.get(key);
      const points = hit.points.map(({ p, sep, id }) => {
        const prev = old?.find((c) => c.id === id);
        return { p, sep, id, pn: prev ? prev.pn : 0, pt: prev ? prev.pt : 0 };
      });
      seen.set(key, points);
      manifolds.push({ A, B, n: hit.normal, points });
    };
    for (let i = 0; i < bodies.length; i += 1) {
      const A = bodies[i];
      if (A.dying) continue;
      for (let j = i + 1; j < bodies.length; j += 1) {
        const B = bodies[j];
        if (!B.dying && overlaps(A.shape.box, B.shape.box)) pairUp(A, B, `${A.id}:${B.id}`);
      }
      statics.forEach((st, k) => {
        if (overlaps(A.shape.box, st.box)) pairUp(A, st, `${A.id}:s${k}`);
      });
    }
    memory.clear();
    for (const [k, v] of seen) memory.set(k, v);

    // Gravity, air, and the hand.
    for (const b of bodies) {
      if (b.dying) continue;
      b.vy += g * dt;
      b.vx *= 1 / (1 + dt * 0.15);
      b.vy *= 1 / (1 + dt * 0.15);
      b.w *= 1 / (1 + dt * 1.2);
    }
    if (s.drag && s.cursor) {
      const b = s.drag.body;
      const c = Math.cos(b.a);
      const sn = Math.sin(b.a);
      const [lx, ly] = s.drag.local;
      const r = [c * lx - sn * ly, sn * lx + c * ly];
      const vp = [b.vx - b.w * r[1], b.vy + b.w * r[0]];
      const om = 26;
      let fx = (om * om * (s.cursor[0] - b.x - r[0]) - 2 * 0.85 * om * vp[0]) * b.m;
      let fy = (om * om * (s.cursor[1] - b.y - r[1]) - 2 * 0.85 * om * vp[1]) * b.m;
      const most = b.m * unit * 900;
      const f = Math.hypot(fx, fy);
      if (f > most) {
        fx *= most / f;
        fy *= most / f;
      }
      b.vx += fx * dt * b.im;
      b.vy += fy * dt * b.im;
      b.w += b.ii * (r[0] * fy - r[1] * fx) * dt;
      b.w *= 0.985;
    }

    // Prepare each contact and apply what it pushed with last step.
    for (const mf of manifolds) {
      const { A, B, n } = mf;
      const imA = A.im || 0;
      const imB = B.im || 0;
      const iiA = A.ii || 0;
      const iiB = B.ii || 0;
      const t = [-n[1], n[0]];
      for (const c of mf.points) {
        c.rA = [c.p[0] - A.x, c.p[1] - A.y];
        c.rB = B.im ? [c.p[0] - B.x, c.p[1] - B.y] : [0, 0];
        const rnA = c.rA[0] * n[1] - c.rA[1] * n[0];
        const rnB = c.rB[0] * n[1] - c.rB[1] * n[0];
        c.massN = 1 / (imA + imB + iiA * rnA * rnA + iiB * rnB * rnB);
        const rtA = c.rA[0] * t[1] - c.rA[1] * t[0];
        const rtB = c.rB[0] * t[1] - c.rB[1] * t[0];
        c.massT = 1 / (imA + imB + iiA * rtA * rtA + iiB * rtB * rtB);
        c.bias = Math.min(maxPush, (0.2 / dt) * Math.max(0, -c.sep - slop));
        const vn = relative(A, B, c)[0] * n[0] + relative(A, B, c)[1] * n[1];
        if (vn < -unit * 3) c.bias = Math.max(c.bias, -0.2 * vn);
        const P = [n[0] * c.pn + t[0] * c.pt, n[1] * c.pn + t[1] * c.pt];
        push(A, B, c, P);
      }
    }
    for (let it = 0; it < ITERATIONS; it += 1) {
      for (const mf of manifolds) {
        const { A, B, n } = mf;
        const t = [-n[1], n[0]];
        for (const c of mf.points) {
          let dv = relative(A, B, c);
          const vn = dv[0] * n[0] + dv[1] * n[1];
          let dPn = c.massN * (-vn + c.bias);
          const pn0 = c.pn;
          c.pn = Math.max(pn0 + dPn, 0);
          dPn = c.pn - pn0;
          push(A, B, c, [n[0] * dPn, n[1] * dPn]);

          dv = relative(A, B, c);
          const vt = dv[0] * t[0] + dv[1] * t[1];
          let dPt = c.massT * -vt;
          const most = 0.55 * c.pn;
          const pt0 = c.pt;
          c.pt = clamp(pt0 + dPt, -most, most);
          dPt = c.pt - pt0;
          push(A, B, c, [t[0] * dPt, t[1] * dPt]);
        }
      }
    }

    const fastest = unit * 60;
    for (const b of bodies) {
      if (b.dying) continue;
      const v = Math.hypot(b.vx, b.vy);
      if (v > fastest) {
        b.vx *= fastest / v;
        b.vy *= fastest / v;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.a += b.w * dt;
    }
  };

  /** Velocity of B's contact point relative to A's. */
  function relative(A, B, c) {
    const vA = [A.vx - A.w * c.rA[1], A.vy + A.w * c.rA[0]];
    const vB = B.im ? [B.vx - B.w * c.rB[1], B.vy + B.w * c.rB[0]] : [0, 0];
    return [vB[0] - vA[0], vB[1] - vA[1]];
  }
  /** Applies impulse P to B at its contact, and -P to A. */
  function push(A, B, c, P) {
    A.vx -= P[0] * A.im;
    A.vy -= P[1] * A.im;
    A.w -= A.ii * (c.rA[0] * P[1] - c.rA[1] * P[0]);
    if (B.im) {
      B.vx += P[0] * B.im;
      B.vy += P[1] * B.im;
      B.w += B.ii * (c.rB[0] * P[1] - c.rB[1] * P[0]);
    }
  }

  const inside = (b, x, y) => {
    const c = Math.cos(b.a);
    const sn = Math.sin(b.a);
    const dx = x - b.x;
    const dy = y - b.y;
    return Math.abs(c * dx + sn * dy) <= b.hw && Math.abs(-sn * dx + c * dy) <= b.hh;
  };
  const keyAt = (x, y) => {
    for (let i = bodies.length - 1; i >= 0; i -= 1) if (!bodies[i].dying && inside(bodies[i], x, y)) return bodies[i];
    return null;
  };


  // ── The keyboard's place and pose ───────────────────────────────────────
  let proj = mat();
  let view = mat();
  let camZ = 1000;

  const rotation = (pitch, yaw, roll) => multiply(rotZ(roll), multiply(rotY(yaw), rotX(pitch)));
  /** A world point's place on the page, CSS px. */
  const toScreen = (p) => {
    const k = camZ / (camZ - p[2]);
    return [W / 2 + (p[0] - W / 2) * k, H / 2 - (p[1] + H / 2) * k];
  };

  /** Fits the keyboard into the room beside the intro, above where keys pile up. */
  const placeBoard = (layout) => {
    const compact = W <= 760;
    buildBoard(compact ? COMPACT : FULL);
    board.pitch = compact ? -0.6 : -0.8;
    board.yaw = compact ? -0.08 : -0.25;
    board.roll = compact ? 0.02 : 0.045;
    const gutter = Math.min(64, Math.max(20, W * 0.04));
    const left = !compact && layout.keep ? layout.keep[2] + unit * 0.8 : gutter;
    const pills = layout.chrome ? layout.chrome.bottom + (compact ? 14 : 22) : 0;
    const top = Math.max(layout.navH + (compact ? 12 : 64), pills);
    const bottom = layout.nameTop - unit * (compact ? 1.45 : 1.9);
    const right = W - gutter;
    // Its size on screen at one px a key, turned to its pose.
    const R = rotation(board.pitch, board.yaw, board.roll);
    const hx = board.wide / 2 + 0.3;
    const hy = board.rows.length / 2 + 0.3;
    let ex = 0;
    let ey = 0;
    for (const x of [-hx, hx]) {
      for (const y of [-hy, hy]) {
        for (const z of [-0.45, PLATE + 0.44]) {
          const p = apply(R, [x, y, z]);
          ex = Math.max(ex, Math.abs(p[0]));
          ey = Math.max(ey, Math.abs(p[1]));
        }
      }
    }
    board.px = Math.min(72, Math.min((right - left) / (2 * ex), (bottom - top) / (2 * ey)) * 0.94);
    board.hidden = !(board.px >= 18);
    board.sx = (left + right) / 2;
    board.sy = (top + bottom) / 2;
  };

  /** This frame's pose: floating, rising in at the start, turned a little toward the cursor. */
  const poseBoard = () => {
    const appear = reduced ? 1 : clamp((s.t - 0.5) / 1.1, 0, 1);
    const ease = 1 - (1 - appear) ** 3;
    board.fade = ease;
    const back = camZ * 0.25;
    const k = camZ / (camZ + back);
    const sy = board.sy + (reduced ? 0 : Math.sin(s.t * 0.9) * 3) + (1 - ease) * 36;
    const X = W / 2 + (board.sx - W / 2) / k;
    const Y = -(H / 2 + (sy - H / 2) / k);
    const sway = reduced ? 0 : Math.sin(s.t * 0.45) * 0.02;
    const R = rotation(board.pitch + board.par[1], board.yaw + board.par[0] + sway, board.roll);
    board.matrix = multiply(translation(X, Y, -back), multiply(R, scaling(board.px / k)));
    // Where each key's face is on the page, for the cursor.
    for (const key of board.keys) {
      const M = multiply(board.matrix, translation(key.cx, key.cy, PLATE));
      const hw = key.wide / 2 - 0.04;
      key.quad = [[hw, 0.46], [-hw, 0.46], [-hw, -0.46], [hw, -0.46]].map(([x, y]) => toScreen(apply(M, [x, y, 0.4])));
    }
  };

  const inQuad = (q, x, y) => {
    let sign = 0;
    for (let i = 0; i < 4; i += 1) {
      const [ax, ay] = q[i];
      const [bx, by] = q[(i + 1) % 4];
      const c = Math.sign((bx - ax) * (y - ay) - (by - ay) * (x - ax));
      if (c && sign && c !== sign) return false;
      if (c) sign = c;
    }
    return true;
  };
  const boardKeyAt = (x, y) => {
    if (board.hidden || board.fade < 0.5) return null;
    for (const key of board.keys) if (key.quad && inQuad(key.quad, x, y)) return key;
    return null;
  };
  const keyMatrix = (key) =>
    multiply(board.matrix, multiply(translation(key.cx, key.cy, PLATE + key.lift - key.press * 0.12), scaling(Math.max(key.scale, 0.001))));

  /** Pops a key off the keyboard: it flies out toward you and falls. */
  const pop = (key) => {
    const M = keyMatrix(key);
    const [sx, sy] = toScreen(apply(M, [0, 0, 0.3]));
    const b = spawn(key.label, sx, sy, {
      white: key.white === 1,
      wide: key.wide,
      free: true,
      vx: (Math.random() - 0.5) * unit * 2.2,
      vy: -unit * (5.5 + Math.random() * 2),
    });
    b.from = { m: M, t: 0 };
    key.gone = true;
    key.back = s.t + REGROW;
    key.scale = 0;
  };

  /** Light runs out across the keyboard from a key. */
  const ripple = (key, power = 0.9) => {
    s.ripples.push({ x: key.cx, y: key.cy, t0: s.t, power, decay: 1.2 });
    if (s.ripples.length > 10) s.ripples.shift();
  };

  /** How lit each key is: a slow wave, the ripples, a press, the cursor near. */
  const idle = look === 1 ? 0.24 : look === 2 ? 0.12 : 0.22;
  const light = () => {
    const t = s.t;
    s.ripples = s.ripples.filter((r) => t - r.t0 < 2.8);
    for (const key of board.keys) {
      let level = idle * (0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.25 - key.cx * 0.33 + key.cy * 0.5)));
      for (const r of s.ripples) {
        const age = t - r.t0;
        const d = Math.hypot(key.cx - r.x, key.cy - r.y);
        level += r.power * Math.exp(-((d - age * 10) ** 2) / 1.4) * Math.exp(-age * r.decay);
      }
      level += key.press * 1.3;
      if (s.cursor && key.quad) {
        const qx = (key.quad[0][0] + key.quad[2][0]) / 2;
        const qy = (key.quad[0][1] + key.quad[2][1]) / 2;
        const d = Math.hypot(s.cursor[0] - qx, s.cursor[1] - qy) / (board.px * 1.8);
        level += 0.7 * Math.exp(-d * d);
      }
      key.level = level * board.fade;
    }
    for (const b of bodies) b.level = idle * 1.1 + b.press * 1.2 + b.lift * 1.4;
  };

  /** Presses the keyboard's key for a label and, unless it only presses, pops it off. */
  const strike = (label, { keep = STAYS.has(label) } = {}) => {
    for (const b of bodies) if (b.label === label) b.press = Math.max(b.press, 0.6);
    const found = board.hidden ? [] : board.keys.filter((k) => k.label === label);
    if (!found.length) {
      if (!keep) typeKey(label, WHITE.has(label));
      return;
    }
    for (const k of found) k.press = 1;
    ripple(found[0]);
    if (!keep) s.pending.push({ key: found[0], at: s.t + 0.07 });
  };

  // ── Motion that isn't physics: hover, press, arrival, leaving ───────────
  const animate = (dt) => {
    const k = (rate) => 1 - Math.exp(-rate * dt);
    for (let i = s.pending.length - 1; i >= 0; i -= 1) {
      if (s.t >= s.pending[i].at) {
        pop(s.pending[i].key);
        s.pending.splice(i, 1);
      }
    }

    // The keyboard turns a little toward the cursor.
    const par = s.cursor
      ? [clamp((s.cursor[0] - board.sx) / W, -0.6, 0.6) * 0.22, clamp((s.cursor[1] - board.sy) / H, -0.6, 0.6) * 0.16]
      : [0, 0];
    board.par[0] += (par[0] - board.par[0]) * k(3);
    board.par[1] += (par[1] - board.par[1]) * k(3);
    poseBoard();
    board.hover = s.cursor && !s.drag ? boardKeyAt(s.cursor[0], s.cursor[1]) : null;
    for (const key of board.keys) {
      key.press *= Math.exp(-dt * 6);
      key.lift += ((board.hover === key ? 0.14 : 0) - key.lift) * k(14);
      if (key.gone && s.t >= key.back) key.gone = false;
      if (!key.gone) key.scale += (1 - key.scale) * k(10);
    }

    light();
    const hover = s.cursor && !s.drag ? keyAt(s.cursor[0], s.cursor[1]) : null;
    for (let i = bodies.length - 1; i >= 0; i -= 1) {
      const b = bodies[i];
      b.scale += ((b.dying ? 0 : 1) - b.scale) * k(b.dying ? 14 : 10);
      if (b.dying && b.scale < 0.02) {
        bodies.splice(i, 1);
        continue;
      }
      if (b.from) {
        b.from.t += dt / 0.45;
        if (b.from.t >= 1) b.from = null;
      }
      b.press *= Math.exp(-dt * 3.5);
      const held = s.drag?.body === b;
      b.lift += ((hover === b ? 0.22 : held ? 0.4 : 0) - b.lift) * k(12);
      // Lean toward the cursor, more the nearer it is.
      let tx = 0;
      let ty = 0;
      if (s.cursor) {
        const dx = s.cursor[0] - b.x;
        const dy = s.cursor[1] - b.y;
        const d = Math.hypot(dx, dy);
        const reach = unit * 2.6;
        if (d > 1 && d < reach) {
          const amt = (1 - d / reach) * 0.3;
          tx = (dx / d) * amt;
          ty = (-dy / d) * amt;
        }
      }
      b.tilt[0] += (tx - b.tilt[0]) * k(8);
      b.tilt[1] += (ty - b.tilt[1]) * k(8);
    }
    // The light follows the cursor, a little above the keys.
    const want = s.cursor ? [s.cursor[0], -s.cursor[1], unit * 3.2] : [W * 0.78, -H * 0.12, unit * 5];
    for (let i = 0; i < 3; i += 1) s.light[i] += (want[i] - s.light[i]) * k(10);
  };

  // ── Drawing ─────────────────────────────────────────────────────────────
  // Each frame is drawn twice: once at half size with only what gives off
  // light, which is blurred near and wide, and once in full. The blur is
  // then added over the picture.
  const NO_CELL = [0, 0, 0, 0];
  const SIZES = [3, 3, 2, 1];
  const BLOOM = [1, 0.6, 1.25][look];
  const glowU = glowProg.uniforms;
  const blurU = blurProg.uniforms;
  const bloomU = bloomProg.uniforms;
  const cornerAt = gl.getAttribLocation(glowProg.p, "aCorner");
  const blurAt = gl.getAttribLocation(blurProg.p, "aPos");
  const bloomAt = gl.getAttribLocation(bloomProg.p, "aPos");

  /** Switches every attribute off but the one the next program reads. */
  const only = (loc, buf) => {
    for (let i = 0; i < 8; i += 1) gl.disableVertexAttribArray(i);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  };

  const drawMesh = (mesh, model, { white = 0, level = 0, cell = NO_CELL, fade = 1, kind = 0, lines = false } = {}) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
    let offset = 0;
    attrs.forEach((loc, i) => {
      if (loc >= 0) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, SIZES[i], gl.FLOAT, false, 36, offset);
      }
      offset += SIZES[i] * 4;
    });
    gl.uniformMatrix4fv(u.uModel, false, model);
    gl.uniform1f(u.uWhite, white);
    gl.uniform1f(u.uLevel, level);
    gl.uniform1f(u.uFade, fade);
    gl.uniform1f(u.uKind, lines ? 3 : kind);
    gl.uniform4f(u.uCell, ...cell);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, lines ? mesh.lbo : mesh.ibo);
    gl.drawElements(lines ? gl.LINES : gl.TRIANGLES, lines ? mesh.lineCount : mesh.count, gl.UNSIGNED_SHORT, 0);
  };

  /** What this frame shows: the solid parts, the caps, and the light under the keyboard's keys. */
  const scene = () => {
    const solid = [];
    const caps = [];
    const glows = [];
    if (!board.hidden && board.fade > 0.01) {
      const fade = board.fade;
      const rows = board.rows.length;
      const shell = meshFor(`case ${board.wide} ${rows}`, () => slab(board.wide / 2 + 0.3, rows / 2 + 0.3, 0.45, 0.34));
      solid.push({ mesh: shell, model: board.matrix, kind: 1, level: idle * 0.8, fade });
      const stem = meshFor("switch", () => slab(0.29, 0.29, PLATE, 0.05));
      for (const key of board.keys) {
        const base = multiply(board.matrix, translation(key.cx, key.cy, 0));
        // Where a cap has popped off its switch shows until it grows back; under glass, always.
        if (look === 1 || key.scale < 0.98) {
          solid.push({ mesh: stem, model: multiply(base, translation(0, 0, PLATE)), kind: 2, level: key.level, fade });
        }
        if (key.scale > 0.01) {
          caps.push({ mesh: capMesh(key.wide), model: keyMatrix(key), white: key.white, level: key.level, cell: key.cell, fade });
        }
        // Light under the key: all around its cap, or under glass a pool round its switch.
        const half = look === 1 ? [0.3, 0.3] : [key.wide / 2 - 0.035, 0.465];
        if (look !== 2) glows.push({ model: base, half, level: key.level, fade });
      }
    }
    for (const b of bodies) {
      const [tx, ty] = b.tilt;
      const amount = Math.hypot(tx, ty);
      const axis = amount > 1e-4 ? [-ty / amount, tx / amount, 0] : [1, 0, 0];
      const z = (b.lift - b.press * 0.14) * unit;
      let model = placeMatrix(b.x, -b.y, z, axis, amount, -b.a, unit * b.scale);
      if (b.from) {
        const t = b.from.t;
        model = blend(b.from.m, model, t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
      }
      caps.push({ mesh: capMesh(b.wide), model, white: b.white, level: b.level, cell: b.cell, fade: 1 });
    }
    // Glass is laid on back to front.
    if (look === 1) caps.sort((a, b) => a.model[14] - b.model[14]);
    return { solid, caps, glows };
  };

  /** Draws the scene: pass 0 the picture, pass 1 only its light. */
  const drawScene = (pass, { solid, caps, glows }) => {
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.useProgram(prog.p);
    gl.uniformMatrix4fv(u.uProj, false, proj);
    gl.uniformMatrix4fv(u.uView, false, view);
    gl.uniform3f(u.uCam, W / 2, -H / 2, camZ);
    gl.uniform3f(u.uLight, ...s.light);
    gl.uniform1f(u.uUnit, unit);
    gl.uniform1f(u.uPass, pass);
    gl.uniform1f(u.uStyle, look);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(u.uAtlas, 0);

    // The solid faces. In wire they sit a hair back, so that their own lines
    // draw over them and the lines behind them are hidden.
    if (look === 2) {
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1, 1);
    }
    for (const item of solid) drawMesh(item.mesh, item.model, item);
    if (look !== 1) for (const item of caps) drawMesh(item.mesh, item.model, item);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    if (look === 2) {
      for (const item of solid) drawMesh(item.mesh, item.model, { ...item, lines: true });
      for (const item of caps) drawMesh(item.mesh, item.model, { ...item, lines: true });
    }

    // Light spilling out from under each key onto the plate.
    if (glows.length) {
      gl.useProgram(glowProg.p);
      only(cornerAt, square);
      gl.uniformMatrix4fv(glowU.uProj, false, proj);
      gl.uniformMatrix4fv(glowU.uView, false, view);
      gl.uniform1f(glowU.uSpread, 0.36);
      gl.uniform1f(glowU.uSoft, look === 1 ? 9 : 7);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.depthMask(false);
      const gain = look === 1 ? 0.5 : 1.2;
      for (const g of glows) {
        gl.uniformMatrix4fv(glowU.uModel, false, g.model);
        gl.uniform2f(glowU.uHalf, g.half[0], g.half[1]);
        gl.uniform1f(glowU.uLevel, g.level * gain);
        gl.uniform1f(glowU.uFade, g.fade);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      gl.useProgram(prog.p);
    }

    // Glass caps last, over all that's behind them.
    if (look === 1) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, pass ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      for (const item of caps) drawMesh(item.mesh, item.model, item);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  };

  /** One direction of blur, from one target into another; dx and dy are in the target's pixels. */
  const blur = (from, to, dx, dy) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb);
    gl.viewport(0, 0, to.w, to.h);
    gl.bindTexture(gl.TEXTURE_2D, from.tex);
    gl.uniform2f(blurU.uStep, dx / to.w, dy / to.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const draw = () => {
    if (dirty) upload();
    const things = scene();
    const bloom = targets && Object.values(targets).every((t) => t.ok);
    if (bloom) {
      const { glow, soft, wideA, wideB } = targets;
      gl.bindFramebuffer(gl.FRAMEBUFFER, glow.fb);
      gl.viewport(0, 0, glow.w, glow.h);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      drawScene(1, things);

      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(blurProg.p);
      only(blurAt, screen);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(blurU.uTex, 0);
      blur(glow, soft, 1.5, 0);
      blur(soft, glow, 0, 1.5);
      blur(glow, wideA, 2.5, 0);
      blur(wideA, wideB, 0, 2.5);
      blur(wideB, wideA, 4, 0);
      blur(wideA, wideB, 0, 4);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawScene(0, things);

    if (bloom) {
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(bloomProg.p);
      only(bloomAt, screen);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, targets.wideB.tex);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, targets.glow.tex);
      gl.uniform1i(bloomU.uNear, 0);
      gl.uniform1i(bloomU.uFar, 1);
      gl.uniform1f(bloomU.uStrength, BLOOM);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.BLEND);
    }
  };

  // ── Loop ────────────────────────────────────────────────────────────────
  let raf = 0;
  let last = 0;
  let acc = 0;

  const tick = (dt) => {
    s.t += dt;
    // As the keyboard arrives, a sweep of light runs across it.
    if (!s.swept && s.t > 0.9) {
      s.swept = true;
      s.ripples.push({ x: -board.wide / 2 - 1.5, y: 0, t0: s.t, power: 1.3, decay: 0.45 });
    }
    // Once the name has risen, the keyboard types it.
    while (s.dropped < FIRST.length && s.t > 2.0 + s.dropped * 0.26 + (s.dropped === FIRST.length - 1 ? 0.22 : 0)) {
      strike(FIRST[s.dropped], { keep: false });
      s.dropped += 1;
    }
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 12) {
      solve(STEP);
      acc -= STEP;
      n += 1;
    }
    if (n === 12) acc = 0;
    animate(dt);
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

  /** Without motion: the name already typed, its keys landed, the caps back. */
  const settle = () => {
    if (s.dropped) return;
    for (const label of FIRST) {
      const key = board.hidden ? null : board.keys.find((k) => k.label === label);
      if (key) pop(key);
      else typeKey(label, true);
    }
    s.dropped = FIRST.length;
    for (let i = 0; i < 5 * 240; i += 1) solve(STEP);
    for (const b of bodies) {
      b.from = null;
      b.scale = 1;
    }
    for (const key of board.keys) {
      key.gone = false;
      key.scale = 1;
    }
  };

  // ── Typing ──────────────────────────────────────────────────────────────
  const onKey = (event) => {
    if (!raf || event.repeat || event.defaultPrevented) return;
    const label = labelOf(event);
    if (!label) return;
    const modifier = label === "shift" || label === "ctrl" || label === "⌥" || label === "⌘";
    if (!modifier && (event.ctrlKey || event.metaKey || event.altKey)) return;
    const target = event.target;
    if (target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName || "")) return;
    if (label === "delete") {
      const newest = [...bodies].reverse().find((b) => !b.dying);
      if (newest) newest.dying = true;
    }
    strike(label);
  };
  if (!reduced) window.addEventListener("keydown", onKey);

  return {
    resize(width, height, ratio, layout) {
      const was = W;
      W = width;
      H = height;
      dpr = ratio;
      layoutNow = layout;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      fitTargets();
      unit = clamp(Math.min(W * 0.056, H * 0.095), 44, 92);
      const left = W > 760 && layout.keep ? layout.keep[2] + unit * 1.5 : unit;
      room = [Math.min(left, W - unit * 4), W - unit * 1.2];
      // Keys already down keep their place across a resize, scaled with the page.
      if (was > 1 && Math.abs(was - W) > 1) {
        for (const b of bodies) {
          b.x *= W / was;
          b.hw = (b.wide * unit) / 2 - unit * 0.035;
          b.hh = unit / 2 - unit * 0.035;
        }
      }
      buildGround(layout);
      camZ = Math.max(H, W * 0.6) * 2.2;
      const fov = 2 * Math.atan(H / 2 / camZ);
      proj = perspective(fov, W / H, camZ * 0.4, camZ * 2);
      view = translation(-W / 2, H / 2, -camZ);
      if (!s.light[2]) s.light = [W * 0.78, -H * 0.12, unit * 5];
      placeBoard(layout);
      poseBoard();
      if (reduced) {
        settle();
        light();
      }
      draw();
    },
    start,
    stop,
    pointer(x, y) {
      if (!reduced) s.cursor = [x, y];
    },
    leave() {
      if (!s.drag) s.cursor = null;
    },
    hits(x, y) {
      return !reduced && Boolean(keyAt(x, y) || boardKeyAt(x, y));
    },
    /** Fallen keys can be grabbed; the keyboard's can be pressed. */
    cursor(x, y) {
      if (reduced) return "";
      if (keyAt(x, y)) return "grab";
      return boardKeyAt(x, y) ? "pointer" : "";
    },
    grab(x, y) {
      if (reduced) return false;
      s.press = { xy: [x, y], at: performance.now() };
      const b = keyAt(x, y);
      if (!b) return false;
      const c = Math.cos(b.a);
      const sn = Math.sin(b.a);
      const dx = x - b.x;
      const dy = y - b.y;
      s.cursor = [x, y];
      s.drag = { body: b, local: [c * dx + sn * dy, -sn * dx + c * dy] };
      // The one in hand is drawn last, over the rest.
      bodies.splice(bodies.indexOf(b), 1);
      bodies.push(b);
      return true;
    },
    release() {
      s.drag = null;
    },
    explode() {
      if (reduced) return;
      const at = s.press && performance.now() - s.press.at < 1500 ? s.press.xy : s.cursor;
      if (!at) return;
      const b = keyAt(at[0], at[1]);
      if (b) {
        // Pressed: it clicks down, lights up and hops.
        b.press = 1;
        b.vy -= unit * 7;
        b.w += (Math.random() - 0.5) * 6;
        return;
      }
      const key = boardKeyAt(at[0], at[1]);
      if (key) {
        key.press = 1;
        ripple(key);
        s.pending.push({ key, at: s.t + 0.07 });
        return;
      }
      // The empty room: the keyboard types the next letter of HELLO WORLD.
      strike(HELLO[s.hello % HELLO.length], { keep: false });
      s.hello += 1;
    },
    destroy() {
      dead = true;
      stop();
      window.removeEventListener("keydown", onKey);
      for (const { vbo, ibo, lbo } of meshes.values()) {
        gl.deleteBuffer(vbo);
        gl.deleteBuffer(ibo);
        gl.deleteBuffer(lbo);
      }
      gl.deleteTexture(texture);
      freeTargets();
      gl.deleteBuffer(square);
      gl.deleteBuffer(screen);
      for (const p of [prog, glowProg, blurProg, bloomProg]) gl.deleteProgram(p.p);
    },
  };
};
