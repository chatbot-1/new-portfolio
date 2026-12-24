/**
 * Sizes a canvas's backing store to its CSS box at the device pixel ratio
 * (capped at 2) and returns a context already scaled to CSS pixels.
 */
export const fitCanvas = (canvas) => {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  // The layout size, not the on-screen one: a card can shrink a demo with a
  // transform, and the demo should still lay itself out at its full size.
  const rect = canvas.getBoundingClientRect();
  const width = canvas.offsetWidth || rect.width;
  const height = canvas.offsetHeight || rect.height;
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
