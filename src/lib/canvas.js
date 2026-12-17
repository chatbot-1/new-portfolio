/**
 * Sizes a canvas's backing store to its CSS box at the device pixel ratio
 * (capped at 2) and returns a context already scaled to CSS pixels.
 */
export const fitCanvas = (canvas) => {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const { width, height } = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(width * dpr));
  const h = Math.max(1, Math.round(height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width, height, dpr };
};

/**
 * Atkinson dithering: turns 0–255 luminance into 1-bit (0 or 1).
 * Only 6/8 of the error is diffused, which keeps highlights and shadows
 * crisp — the look of early Macintosh images.
 */
export const atkinson = (luminance, w, h) => {
  const buffer = Float32Array.from(luminance);
  const bits = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      const value = buffer[i];
      const on = value >= 128;
      bits[i] = on ? 1 : 0;
      const error = (value - (on ? 255 : 0)) / 8;
      if (x + 1 < w) buffer[i + 1] += error;
      if (x + 2 < w) buffer[i + 2] += error;
      if (y + 1 < h) {
        if (x > 0) buffer[i + w - 1] += error;
        buffer[i + w] += error;
        if (x + 1 < w) buffer[i + w + 1] += error;
      }
      if (y + 2 < h) buffer[i + 2 * w] += error;
    }
  }
  return bits;
};

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOutCubic = (t) => 1 - (1 - t) ** 3;
export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const smoothstep = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Standard normal sample (Box–Muller). */
export const gaussian = () => {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

/** Sets a canvas font that matches the page's text face (Funnel Sans). */
let fontFamily = "";
export const setFont = (ctx, size, weight = 500) => {
  fontFamily ||= getComputedStyle(document.documentElement).getPropertyValue("--font-text").trim()
    || "system-ui, sans-serif";
  ctx.font = `${weight} ${size}px ${fontFamily}`;
};
