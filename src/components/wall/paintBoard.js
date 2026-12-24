import { GRID, PALETTE } from "../../../shared/wall";

const UNLIT = "#212121";
const TAU = Math.PI * 2;

const valueAt = (dots, i) => (typeof dots === "string" ? dots.charCodeAt(i) - 48 : dots[i]);

/**
 * Paints a GRID × GRID board of lights into a square of `size` CSS px.
 * `dots` is the stored string or an array of colour indexes. While a board
 * powers up, `level(i)` (0–1) says how far each light has come on.
 */
export const paintBoard = (ctx, size, dots, level) => {
  const cell = size / GRID;
  const r = cell * 0.36;
  const at = (i) => [((i % GRID) + 0.5) * cell, (Math.floor(i / GRID) + 0.5) * cell];
  ctx.clearRect(0, 0, size, size);

  // Unlit lights, in one path.
  ctx.fillStyle = UNLIT;
  ctx.beginPath();
  for (let i = 0; i < GRID * GRID; i += 1) {
    if (valueAt(dots, i) && (!level || level(i) >= 1)) continue;
    const [x, y] = at(i);
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, TAU);
  }
  ctx.fill();

  if (!level) {
    // Fully on: one glow path and one core path per colour.
    for (let v = 1; v < PALETTE.length; v += 1) {
      const glow = new Path2D();
      const core = new Path2D();
      let any = false;
      for (let i = 0; i < GRID * GRID; i += 1) {
        if (valueAt(dots, i) !== v) continue;
        const [x, y] = at(i);
        glow.moveTo(x + r * 1.9, y);
        glow.arc(x, y, r * 1.9, 0, TAU);
        core.moveTo(x + r, y);
        core.arc(x, y, r, 0, TAU);
        any = true;
      }
      if (!any) continue;
      ctx.fillStyle = PALETTE[v].hex;
      ctx.globalAlpha = 0.16;
      ctx.fill(glow);
      ctx.globalAlpha = 1;
      ctx.fill(core);
    }
    return;
  }

  // Powering up: each light fades in with a brief white flash.
  for (let i = 0; i < GRID * GRID; i += 1) {
    const v = valueAt(dots, i);
    const t = v ? level(i) : 0;
    if (t <= 0) continue;
    const [x, y] = at(i);
    ctx.fillStyle = PALETTE[v].hex;
    ctx.globalAlpha = t * 0.16;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.9, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = t;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    if (t < 1) {
      ctx.globalAlpha = Math.sin(t * Math.PI) * 0.85;
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(x, y, r * 0.8, 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
};
