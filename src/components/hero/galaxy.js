/**
 * The galaxy behind the apparition: a spiral of ~30k stars around a black hole
 * that sits behind the rider's head like a dark eclipse.
 *
 * The hole bends light the way a real one does (the point-lens equation), so
 * the far side of its glowing disk is lifted into an arc over the shadow, the
 * stars behind it smear into a ring, and nothing that passes inside the shadow
 * gets out. The cursor bends light too, on a smaller scale, and a scatter sends
 * a gravitational wave rolling across the page.
 *
 * Units: one unit is the radius of the hole's shadow; the caller says how many
 * CSS pixels that is.
 */
import { POINT_FRAG, program } from "./gl";

const STRIDE = 7; // radius angle height | value seed kind spin
const KIND = { disk: 0, galaxy: 1, ring: 2, star: 3, cloud: 4 };

const gauss = () => {
  let u = 0;
  while (!u) u = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
};

const buildGalaxy = (compact) => {
  const k = compact ? 0.5 : 1;
  const counts = {
    disk: Math.round(11000 * k),
    ring: Math.round(1800 * k),
    arms: Math.round(20000 * k),
    haze: Math.round(7000 * k),
    clouds: Math.round(520 * k),
    stars: Math.round(1400 * k),
  };
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const vertices = new Float32Array(total * STRIDE);
  let n = 0;
  const push = (a, b, c, value, kind, spin) => {
    vertices.set([a, b, c, value, Math.random(), kind, spin], n * STRIDE);
    n += 1;
  };
  const TAU = Math.PI * 2;

  // The disk of matter falling in, hottest at its inner edge, with a few clumps
  // that shear into streaks as they orbit. It comes first: the faint second
  // image under the hole is drawn for these points only.
  for (let i = 0; i < counts.disk; i += 1) {
    let r;
    let theta;
    let spin = 0.9 + 0.2 * Math.random();
    if (Math.random() < 0.3) {
      const clump = (Math.random() * 14) | 0;
      r = 1.6 + (clump % 7) * 0.22 + gauss() * 0.05;
      theta = clump * 2.4 + gauss() * 0.3;
      spin = 1;
    } else {
      r = 1.55 + 1.9 * Math.random() ** 1.8;
      theta = Math.random() * TAU;
    }
    const heat = 1 - (r - 1.5) / 2;
    push(r, theta, gauss() * 0.012 * r, 0.25 + 0.75 * heat * (0.5 + 0.5 * Math.random()), KIND.disk, spin);
  }
  // The photon ring: a thin bright edge right on the shadow, in a soft glow.
  for (let i = 0; i < counts.ring; i += 1) {
    const glow = i % 6 === 0;
    push(1 + Math.abs(gauss()) * (glow ? 0.12 : 0.03), Math.random() * TAU, 0, glow ? 2 : 0.4 + 0.6 * Math.random(), KIND.ring, 1);
  }
  // Two trailing arms, logarithmic spirals that widen as they go.
  const armAngle = (r) => Math.log(r / 4.3) * 3.4;
  for (let i = 0; i < counts.arms; i += 1) {
    const r = 4.3 + 22 * Math.random() ** 1.8;
    const theta = (i % 2) * Math.PI + armAngle(r) + (gauss() * (0.32 + 0.045 * r)) / r;
    const value = Math.random() < 0.05 ? 1 : 0.15 + 0.5 * Math.random();
    push(r, theta, gauss() * (0.05 + 0.006 * r), value, KIND.galaxy, 1);
  }
  // The faint disk between the arms.
  for (let i = 0; i < counts.haze; i += 1) {
    push(4 + 24 * Math.random() ** 1.5, Math.random() * TAU, gauss() * 0.08, 0.08 + 0.25 * Math.random(), KIND.galaxy, 1);
  }
  // Glowing gas: a haze around the core, then clouds strung along the arms.
  for (let i = 0; i < counts.clouds; i += 1) {
    if (i % 4 === 0) {
      push(1.6 + 4 * Math.random() ** 1.5, Math.random() * TAU, gauss() * 0.3, 0.8, KIND.cloud, 1);
      continue;
    }
    const r = 4.6 + 16 * Math.random() ** 1.4;
    const theta = (i % 2) * Math.PI + armAngle(r) + (gauss() * (0.2 + 0.03 * r)) / r;
    push(r, theta, gauss() * 0.05, 1, KIND.cloud, 1);
  }
  // Far stars, scattered over the whole page.
  for (let i = 0; i < counts.stars; i += 1) {
    push(Math.random(), Math.random(), 0, Math.random() ** 3, KIND.star, 0);
  }
  return { vertices, total: n, diskCount: counts.disk };
};

const GALAXY_VERT = `
precision highp float;
attribute vec3 aA; // disk: radius, angle, height (units). Star: x, y (0..1 of the page)
attribute vec4 aB; // value, seed, kind, spin

uniform vec2 uRes;     // canvas size, CSS px
uniform vec3 uHole;    // centre x, y (CSS px); CSS px per unit
uniform vec3 uView;    // tilt, roll, focal length (units)
uniform float uTime;
uniform float uOpen;   // 0 → 1 as the hole opens and the arms unfurl
uniform float uStars;
uniform float uImage;  // 1: the direct image. -1: the faint second image under the hole
uniform float uWave;   // seconds since a gravitational wave left the hole
uniform float uDot;    // dot size, device px
uniform vec3 uPointer; // x, y (CSS px), presence 0 → 1
uniform vec3 uGlitch;  // band centre y, half height, shift (CSS px)
uniform vec4 uDim;     // keep it quiet behind the intro copy: left, top, right, bottom
uniform float uNavH;   // and under the nav

varying float vAlpha;
varying float vShape;

const float LENS = 1.8; // Einstein radius for light from far behind, in units

float hash(float n) { return fract(sin(n) * 43758.5453123); }

// Point-lens magnification of the image of a source at u = beta / thetaE.
float magnify(float u, float image) {
  float base = (u * u + 2.0) / (2.0 * u * sqrt(u * u + 4.0) + 0.0001);
  return clamp(base + 0.5 * image, 0.0, 6.0);
}

void main() {
  float value = aB.x;
  float seed = aB.y * 97.0;
  float kind = aB.z;
  float spin = aB.w;
  float t = uTime;
  float mass = 1.0 - pow(1.0 - smoothstep(0.0, 0.45, uOpen), 3.0); // it opens from a point
  float open = smoothstep(0.15, 1.0, uOpen);

  vec2 q;             // where it sits on the sky, relative to the hole, in units
  float behind = 0.0; // how far behind the hole: how strongly its light bends
  float alpha = 1.0;
  float size = 1.0;
  vShape = 0.0;

  if (kind > 2.5 && kind < 3.5) {
    // A far star.
    q = (aA.xy * uRes - uHole.xy) / uHole.z * vec2(1.0, -1.0);
    behind = 10000.0;
    float twinkle = 0.55 + 0.45 * sin(t * (0.6 + 2.2 * hash(seed)) + seed * 5.0);
    alpha = (0.15 + 0.85 * value) * twinkle * uStars * 0.75;
    size = 0.7 + 1.2 * value;
    if (value > 0.97) {
      size = 7.0;
      vShape = 3.0;
    }
  } else if (kind > 1.5 && kind < 2.5) {
    // Light that has wrapped around the hole: a ring facing us whatever the tilt.
    float a = aA.y - t * 0.8;
    float rr = aA.x * mass * (1.0 + 0.01 * sin(t * 3.0 + seed));
    q = vec2(cos(a), sin(a)) * rr;
    behind = -1.0;
    alpha = (0.55 + 0.45 * sin(t * 5.0 + seed * 13.0)) * smoothstep(0.0, 0.3, uOpen);
    alpha *= 1.0 - 0.35 * cos(a);
    if (value > 1.5) {
      size = 10.0;
      vShape = 1.0;
      alpha *= 0.12;
    } else {
      alpha *= value;
      size = 1.2;
    }
  } else {
    // The disk and the galaxy: orbit, tilt toward us, then roll.
    float r = aA.x;
    bool disk = kind < 0.5;
    float w = disk ? 1.1 * pow(r, -1.5) : 0.02;
    float unwind = disk ? 0.0 : (1.0 - open) * (1.0 - open) * 4.0 * 6.0 / (r + 2.0);
    float phi = aA.y - spin * w * t - unwind;
    vec3 p = vec3(r * cos(phi), aA.z, r * sin(phi));
    float ct = cos(uView.x);
    float st = sin(uView.x);
    p = vec3(p.x, p.y * ct - p.z * st, p.y * st + p.z * ct);
    float persp = uView.z / max(uView.z - p.z, 0.5);
    q = p.xy * persp;
    behind = -p.z;
    if (disk) {
      // The side swinging toward us burns brighter.
      alpha = value * (1.0 - 0.75 * cos(phi) * ct * spin) * smoothstep(0.1, 0.5, uOpen);
      size = 1.1;
    } else {
      float reveal = mix(3.0, 34.0, open);
      alpha = value * (1.0 - smoothstep(reveal - 5.0, reveal, r));
      if (kind > 3.5) {
        size = 9.0 + 9.0 * hash(seed + 2.0);
        vShape = 1.0;
      } else {
        size = 0.7 + 0.8 * value;
      }
    }
    // Close to us, out of focus.
    float near = smoothstep(1.25, 2.4, persp);
    size *= persp * (1.0 + 3.0 * near);
    alpha *= 1.0 - 0.75 * near;
    if (near > 0.35) vShape = 1.0;
    float cr = cos(uView.y);
    float sr = sin(uView.y);
    q = vec2(q.x * cr - q.y * sr, q.x * sr + q.y * cr);
  }

  // The hole bends the light of everything behind it.
  float b = length(q);
  vec2 dir = q / max(b, 0.0001);
  float e2 = behind > 0.0 ? LENS * LENS * mass * behind / (behind + 3.0) : 0.0;
  float mag = 1.0;
  if (e2 > 0.0001) {
    float root = sqrt(b * b + 4.0 * e2);
    q = dir * (uImage > 0.0 ? b + root : b - root) * 0.5;
    mag = magnify(b / sqrt(e2), uImage);
  } else if (uImage < 0.0) {
    mag = 0.0;
  }
  // Light that passes inside the shadow never reaches us.
  if (behind > 0.0 && length(q) < mass) mag = 0.0;

  vec2 s = uHole.xy + vec2(q.x, -q.y) * uHole.z;

  // So does the cursor, on a smaller scale.
  if (uPointer.z > 0.01 && uImage > 0.0) {
    vec2 d = s - uPointer.xy;
    float db = length(d);
    float pe = 28.0 * uPointer.z;
    float root = sqrt(db * db + 4.0 * pe * pe);
    s = uPointer.xy + d / max(db, 0.001) * (db + root) * 0.5;
    mag *= min(magnify(db / pe, 1.0), 3.0);
  }

  // A gravitational wave rolling out from the hole.
  if (uWave < 3.0) {
    vec2 o = s - uHole.xy;
    float rho = length(o);
    float front = uWave * 700.0;
    float band = exp(-pow((rho - front) / 80.0, 2.0)) * (1.0 - smoothstep(0.8, 3.0, uWave));
    s += o / max(rho, 1.0) * sin((rho - front) * 0.08) * 12.0 * band;
    mag *= 1.0 + 1.5 * band;
  }

  s.x += step(abs(s.y - uGlitch.x), uGlitch.y) * uGlitch.z;

  gl_Position = vec4(s.x / uRes.x * 2.0 - 1.0, 1.0 - s.y / uRes.y * 2.0, 0.0, 1.0);

  vec2 gap = max(max(uDim.xy - s, s - uDim.zw), 0.0);
  float quiet = mix(0.3, 1.0, smoothstep(0.0, 70.0, length(gap)));
  quiet *= mix(0.35, 1.0, smoothstep(uNavH * 0.7, uNavH * 1.5, s.y));

  float gain = kind < 0.5 ? 0.75 : kind < 1.5 ? 0.5 : kind < 2.5 ? 1.0 : kind < 3.5 ? 1.0 : 0.075;
  vAlpha = alpha * mag * quiet * gain;
  gl_PointSize = vAlpha < 0.002 ? 0.0 : uDot * size;
}
`;

/**
 * Builds the galaxy in an existing WebGL context. Throws if its shader fails,
 * so the caller can carry on without it.
 */
export const createGalaxy = (gl, { compact = false } = {}) => {
  const shader = program(gl, GALAXY_VERT, POINT_FRAG);
  const { vertices, total, diskCount } = buildGalaxy(compact);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  const aA = gl.getAttribLocation(shader.p, "aA");
  const aB = gl.getAttribLocation(shader.p, "aB");

  return {
    /** Draws with additive blending over whatever is already on the canvas. */
    draw(o) {
      const u = shader.uniforms;
      gl.useProgram(shader.p);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(aA);
      gl.enableVertexAttribArray(aB);
      gl.vertexAttribPointer(aA, 3, gl.FLOAT, false, STRIDE * 4, 0);
      gl.vertexAttribPointer(aB, 4, gl.FLOAT, false, STRIDE * 4, 12);
      gl.uniform2f(u.uRes, o.W, o.H);
      gl.uniform3f(u.uHole, ...o.hole);
      gl.uniform3f(u.uView, ...o.view);
      gl.uniform1f(u.uTime, o.time);
      gl.uniform1f(u.uOpen, o.open);
      gl.uniform1f(u.uStars, o.stars);
      gl.uniform1f(u.uWave, o.wave);
      gl.uniform1f(u.uDot, o.dot);
      gl.uniform3f(u.uPointer, ...o.pointer);
      gl.uniform3f(u.uGlitch, ...o.glitch);
      gl.uniform4f(u.uDim, ...o.dim);
      gl.uniform1f(u.uNavH, o.navH);
      gl.uniform1f(u.uImage, 1);
      gl.drawArrays(gl.POINTS, 0, total);
      gl.uniform1f(u.uImage, -1);
      gl.drawArrays(gl.POINTS, 0, diskCount);
      gl.disableVertexAttribArray(aA);
      gl.disableVertexAttribArray(aB);
    },
    destroy() {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(shader.p);
    },
  };
};
