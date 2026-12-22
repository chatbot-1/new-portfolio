/**
 * The ride's motorcycle and its rider as a fine cloud of points of light.
 *
 * The points are sampled, when the page loads, from one greyscale atlas
 * (assets/ride/bike.jpg) built from two photos: a studio shot of the bike,
 * side on, and a rider in leathers (Unsplash, @antesamarzija), cut out,
 * mirrored and posed on it: hands on the bar, seat, boot on the peg. Every
 * point takes the photo's brightness where it lands, and edges and
 * highlights get extra points, so the bike and the rider read as themselves.
 *
 * The atlas holds the bike with its rider (brightness, then coverage), then
 * the turning part of each wheel. The photo hides part of each wheel, so the
 * spokes were rebuilt from the parts it shows (the wheels have five
 * identical spokes): nothing missing shows as they turn.
 *
 * Coordinates are millimetres in the bike's own space: x forward from under
 * the rear axle, y up from the road.
 */
import atlasUrl from "../../assets/ride/bike.jpg?url";
import { clamp, easeOutCubic, smoothstep } from "../../lib/canvas";

export const BIKE = {
  rear: [2.7, 320], // axle
  front: [1403.2, 296.9],
  rRear: 320, // 190/55 ZR17
  rFront: 297, // 120/70 ZR17
  nose: 1700,
  tail: -340,
  top: 1765, // the rider's helmet
  lens: [1364, 820], // the headlight's ring
  tailLight: [-234, 789],
};

/** Where things sit in the atlas: mm a pixel, the body's two planes, then each wheel's two. */
const ATLAS = {
  step: 2.4380952,
  body: { w: 860, h: 753, x0: -370, y1: 1815 },
  wheels: [
    { x: 0, y: 1506, size: 187, half: 227.9619 },
    { x: 374, y: 1506, size: 182, half: 221.8667 },
  ],
};

const BASE = 6.2; // mm between points, all over
const EDGE = 3.4; // mm between the extra points on edges and highlights
const BUCKETS = 16;
const BLUR = 3; // copies of a wheel drawn round its turn in one frame

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** One plane of the atlas: its red channel, w × h from (x, y). */
const plane = (data, W, x, y, w, h) => {
  const out = new Uint8Array(w * h);
  for (let v = 0; v < h; v += 1) {
    const row = ((y + v) * W + x) * 4;
    for (let u = 0; u < w; u += 1) out[v * w + u] = data[row + u * 4];
  }
  return out;
};

/** Bilinear, at a point in pixel space (pixel centres at +0.5). */
const bil = (P, w, h, u, v) => {
  const x = u - 0.5;
  const y = v - 0.5;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  if (x0 < 0 || y0 < 0 || x0 >= w - 1 || y0 >= h - 1) return 0;
  const fx = x - x0;
  const fy = y - y0;
  const i = y0 * w + x0;
  return (P[i] * (1 - fx) + P[i + 1] * fx) * (1 - fy) + (P[i + w] * (1 - fx) + P[i + w + 1] * fx) * fy;
};

/** How much of an edge each pixel sits on: brightness and coverage both. */
const edgesOf = (L, A, w, h) => {
  const E = new Float32Array(w * h);
  for (let v = 1; v < h - 1; v += 1) {
    for (let u = 1; u < w - 1; u += 1) {
      const i = v * w + u;
      if (A[i] < 8 && A[i - 1] < 8 && A[i + 1] < 8 && A[i - w] < 8 && A[i + w] < 8) continue;
      const gl = Math.hypot(L[i + 1] - L[i - 1], L[i + w] - L[i - w]) / 255;
      const ga = Math.hypot(A[i + 1] - A[i - 1], A[i + w] - A[i - w]) / 255;
      E[i] = Math.min(1, gl * 2.2 + ga * 1.6);
    }
  }
  return E;
};

/** Lets the page breathe between slices of work. */
const breathe = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Points for one picture: a jittered grid over all of it, and a finer one
 * that keeps a point only where the picture has an edge or a highlight.
 * (ox, oy) is the mm of the picture's top-left corner; its rows run down.
 */
const sample = async ({ L, A, w, h, ox, oy }, seed) => {
  const st = ATLAS.step;
  const E = edgesOf(L, A, w, h);
  const xs = [];
  const ys = [];
  const tones = [];
  let n = 0;
  let since = performance.now();
  const tier = async (spacing, edgesOnly) => {
    const c = spacing / st;
    const nu = Math.ceil(w / c);
    const nv = Math.ceil(h / c);
    for (let j = 0; j < nv; j += 1) {
      if (performance.now() - since > 8) {
        await breathe();
        since = performance.now();
      }
      for (let i = 0; i < nu; i += 1) {
        n += 1;
        const u = (i + hash(n * 1.31 + seed)) * c;
        const v = (j + hash(n * 2.77 + seed * 3.1)) * c;
        if (bil(A, w, h, u, v) < 128) continue;
        const l = bil(L, w, h, u, v) / 255;
        const edge = Math.min(1, bil(E, w, h, u, v) + Math.max(0, l - 0.62) * 1.2);
        if (edgesOnly && hash(n * 5.13 + seed) >= edge) continue;
        xs.push(ox + u * st);
        ys.push(oy - v * st);
        tones.push(clamp(0.14 + 0.86 * l ** 0.6 + 0.2 * edge, 0, 1));
      }
    }
  };
  await tier(BASE, false);
  await tier(EDGE, true);
  return byTone(xs, ys, tones, seed);
};

/** One set, grouped by how bright its points are, so each brightness is one fill. */
const byTone = (xs, ys, tones, seed) => {
  const n = xs.length;
  const bucketOf = (t) => Math.min(BUCKETS - 1, Math.floor(t * BUCKETS));
  const start = new Uint32Array(BUCKETS + 1);
  for (let i = 0; i < n; i += 1) start[bucketOf(tones[i]) + 1] += 1;
  for (let b = 0; b < BUCKETS; b += 1) start[b + 1] += start[b];
  const next = start.slice(0, BUCKETS);
  const out = {
    n,
    x: new Float32Array(n),
    y: new Float32Array(n),
    tone: new Float32Array(n),
    rank: new Float32Array(n), // for thinning out where device pixels are few
    start,
  };
  for (let i = 0; i < n; i += 1) {
    const j = (next[bucketOf(tones[i])] += 1) - 1;
    out.x[j] = xs[i];
    out.y[j] = ys[i];
    out.tone[j] = tones[i];
    out.rank[j] = hash(i * 1.37 + seed * 91.1);
  }
  return out;
};

/** A picture of a plane: black where the bike is (its silhouette), or white as bright as it is. */
const pictureOf = ({ L, A, w, h }, kind) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  const img = g.createImageData(w, h);
  for (let i = 0; i < w * h; i += 1) {
    const v = kind === "light" ? 255 : 0;
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = kind === "light" ? (L[i] / 255) ** 0.6 * A[i] : A[i];
  }
  g.putImageData(img, 0, 0);
  return c;
};

const read = async (img) => {
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const data = g.getImageData(0, 0, W, H).data;
  const st = ATLAS.step;
  const { w, h, x0, y1 } = ATLAS.body;
  const body = { L: plane(data, W, 0, 0, w, h), A: plane(data, W, 0, h, w, h), w, h, ox: x0, oy: y1 };
  const wheels = ATLAS.wheels.map((wh) => ({
    L: plane(data, W, wh.x, wh.y, wh.size, wh.size),
    A: plane(data, W, wh.x + wh.size, wh.y, wh.size, wh.size),
    w: wh.size,
    h: wh.size,
    ox: -wh.half,
    oy: wh.half,
  }));
  const pics = [body, ...wheels];
  const sets = [];
  for (const [i, p] of pics.entries()) sets.push(await sample(p, 17 + i * 31));
  return {
    sets,
    pics: pics.map((p) => ({ dark: pictureOf(p, "dark"), light: pictureOf(p, "light"), x0: p.ox, y1: p.oy, w: p.w * st, h: p.h * st })),
    body,
  };
};

let loading = null;
export const loadBike = () => {
  loading ??= new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("ride: the bike's picture did not load"));
    img.src = atlasUrl;
  })
    .then(read)
    .catch((err) => {
      loading = null;
      throw err;
    });
  return loading;
};

/**
 * The points, drawn into a layer of their own so they can glow and catch the
 * lamps' light, plus the dust that streams off the bike and its rider. While
 * they're still, they come from pictures drawn once; when the cursor stirs
 * them, or they gather, each is drawn where it is.
 */
export const createBikePoints = ({ sets, pics, body: bodyPic }) => {
  const [body, rear, front] = sets;
  const all = [body, rear, front];
  const centres = [
    [0, 0],
    [BIKE.rear[0], BIKE.rear[1]],
    [BIKE.front[0], BIKE.front[1]],
  ];
  const total = body.n + rear.n + front.n;
  // Where each point is held off its place, CSS px: scattered by the cursor.
  const ox = new Float32Array(total);
  const oy = new Float32Array(total);
  const vx = new Float32Array(total);
  const vy = new Float32Array(total);
  // Where each comes in from when the bike first gathers, and when.
  const fromX = new Float32Array(total);
  const fromY = new Float32Array(total);
  const delay = new Float32Array(total);
  {
    let k = 0;
    all.forEach((set, s) => {
      for (let i = 0; i < set.n; i += 1, k += 1) {
        const r1 = hash(k * 3.1);
        const r2 = hash(k * 7.7 + 1.3);
        const r3 = hash(k * 1.9 + 4.1);
        // From behind, on the wind: a long stream that tightens into the bike.
        fromX[k] = -(120 + 900 * r1 ** 1.6);
        fromY[k] = (r2 - 0.5) * (60 + 200 * r1);
        const along = (set.x[i] + centres[s][0] - BIKE.tail) / (BIKE.nose - BIKE.tail);
        delay[k] = 0.05 + along * 0.7 + r3 * 0.6;
      }
    });
  }
  const GATHER = 1.2; // seconds each point takes to arrive
  const GATHERED = 2.6; // by when they all have

  // Points on the trailing edges, where dust comes off: nothing just behind them.
  const trailing = [];
  {
    const st = ATLAS.step;
    const { A, w, h, ox: x0, oy: y1 } = bodyPic;
    for (let i = 0; i < body.n; i += 1) {
      const u = (body.x[i] - x0) / st;
      const v = (y1 - body.y[i]) / st;
      if (body.y[i] > 60 && bil(A, w, h, u - 18 / st, v) < 20 && bil(A, w, h, u - 36 / st, v) < 20) trailing.push(i);
    }
  }

  const layer = document.createElement("canvas");
  const lctx = layer.getContext("2d");
  const half = document.createElement("canvas");
  const hctx = half.getContext("2d");
  const glow = document.createElement("canvas");
  const gctx = glow.getContext("2d");
  const FILL = Array.from({ length: BUCKETS }, (_, b) => {
    const t = (b + 0.5) / BUCKETS;
    return `rgba(255,255,255,${(0.1 + 0.9 * t ** 1.15).toFixed(3)})`;
  });

  // Each set drawn once, still, at the current scale.
  const sprites = all.map(() => ({ canvas: document.createElement("canvas"), key: "" }));

  const dust = [];
  let spawn = 0;
  let stirred = false;

  /** Draw a set's points with ctx already placed so (0, 0) is its centre, y up in mm × k. */
  const plotStill = (g, set, k, keep, size, offX, offY) => {
    for (let b = 0; b < BUCKETS; b += 1) {
      g.fillStyle = FILL[b];
      const sz = size * (0.85 + (0.4 * b) / BUCKETS);
      const hs = sz / 2;
      const cut = keep * (0.6 + (0.8 * b) / BUCKETS);
      g.beginPath();
      for (let i = set.start[b]; i < set.start[b + 1]; i += 1) {
        if (set.rank[i] > cut) continue;
        g.rect(offX + set.x[i] * k - hs, offY - set.y[i] * k - hs, sz, sz);
      }
      g.fill();
    }
  };
  const spriteOf = (s, k, keep, size) => {
    const sp = sprites[s];
    const key = `${k.toFixed(4)}|${keep.toFixed(3)}|${size.toFixed(3)}`;
    const pic = pics[s];
    if (sp.key !== key) {
      const pad = 4;
      sp.canvas.width = Math.ceil(pic.w * k) + pad * 2;
      sp.canvas.height = Math.ceil(pic.h * k) + pad * 2;
      const g = sp.canvas.getContext("2d");
      g.clearRect(0, 0, sp.canvas.width, sp.canvas.height);
      plotStill(g, all[s], k, keep, size, pad - pic.x0 * k, pad + pic.y1 * k);
      sp.key = key;
      sp.pad = pad;
    }
    return sp;
  };

  /**
   * f: at (page x of bike x 0), roadY, mm, dpr, bob (mm), pitch, turnRear,
   *    turnFront (radians), t (since the points arrived), dt, speed (px a
   *    second the road goes by), boost (0–1, the throttle opened past
   *    cruising), cursor, lamps ([{x, y, power}]), reduced
   */
  const draw = (ctx, f) => {
    const { at, roadY, mm, dpr } = f;
    const gathered = f.reduced ? 1 : smoothstep(0, GATHERED, f.t);
    // Room around the bike for scattered points; while they gather, for the stream behind it too.
    const pad = gathered < 1 ? 170 : 90;
    const lx = Math.floor(gathered < 1 ? Math.min(0, at + BIKE.tail * mm - 1100) : at + BIKE.tail * mm - pad);
    const ly = Math.floor(roadY - (BIKE.top + 40) * mm - pad);
    const lw = Math.ceil(at + BIKE.nose * mm + pad - lx);
    const lh = Math.ceil((BIKE.top + 40) * mm + pad + 30);
    const pw = Math.round(lw * dpr);
    const ph = Math.round(lh * dpr);
    if (layer.width !== pw || layer.height !== ph) {
      layer.width = pw;
      layer.height = ph;
      half.width = Math.ceil(pw / 2);
      half.height = Math.ceil(ph / 2);
      glow.width = Math.ceil(pw / 6);
      glow.height = Math.ceil(ph / 6);
    }
    const k = mm * dpr;
    // Fewer points where device pixels are few: about four device px apart at most.
    const keep = clamp(((BASE * k) / 3.4) ** 2, 0.22, 1);
    const size = clamp(k * 2.7, 0.9, 2.3);
    const baseX = (at - lx) * dpr;
    const baseY = (roadY - ly) * dpr;
    const pivot = 700;

    // The cursor scatters the points near it; they spring back.
    const cur = f.cursor && !f.reduced ? f.cursor : null;
    const near = cur && cur[0] > lx - 80 && cur[0] < lx + lw + 80 && cur[1] > ly - 80 && cur[1] < ly + lh + 80;
    const moving = near || stirred;
    const live = moving || gathered < 1;
    stirred = false;
    const dt = Math.min(f.dt, 1 / 30);
    const R = clamp(110 * (mm / 0.25), 60, 130);

    // The silhouette, so nothing behind the bike shows through it.
    const place = (g, s, turn, bob, scale, dx = 0) => {
      const [cx, cy] = centres[s];
      if (s === 0) {
        // the body bobs and pitches about a point under the engine
        g.setTransform(scale, -f.pitch * scale, 0, scale, baseX0(g) + cx * k + dx, baseY0(g) - (cy + bob + (cx - pivot) * f.pitch) * k);
      } else {
        g.setTransform(scale, 0, 0, scale, baseX0(g) + cx * k + dx, baseY0(g) - cy * k);
        g.rotate(turn);
      }
    };
    // where (0, 0) of the bike lands, in the context's device px
    const onPage = (g) => g === ctx;
    const baseX0 = (g) => (onPage(g) ? at * dpr : baseX);
    const baseY0 = (g) => (onPage(g) ? roadY * dpr : baseY);

    ctx.save();
    ctx.globalAlpha = 0.94 * gathered ** 2;
    pics.forEach((pic, s) => {
      place(ctx, s, s === 1 ? f.turnRear : f.turnFront, f.bob, 1);
      const px = ATLAS.step * k;
      ctx.drawImage(pic.dark, pic.x0 * k, -pic.y1 * k, pic.dark.width * px, pic.dark.height * px);
    });
    ctx.restore();

    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = "source-over";
    lctx.clearRect(0, 0, pw, ph);

    // A faint copy of the photo under the points, for the shapes between them.
    lctx.save();
    lctx.globalAlpha = 0.24 * gathered ** 3;
    pics.forEach((pic, s) => {
      place(lctx, s, s === 1 ? f.turnRear : f.turnFront, f.bob, 1);
      const px = ATLAS.step * k;
      lctx.drawImage(pic.light, pic.x0 * k, -pic.y1 * k, pic.light.width * px, pic.light.height * px);
    });
    lctx.restore();

    // With the throttle open, the points leave a short streak behind them.
    const boost = f.boost || 0;
    const streak = boost * k * 22;
    if (streak > 0.6 && gathered >= 1) {
      all.forEach((set, s) => {
        const sp = spriteOf(s, k, keep, size);
        for (let i = 4; i >= 1; i -= 1) {
          lctx.save();
          lctx.globalAlpha = 0.3 * boost * (1 - i / 5);
          place(lctx, s, s === 1 ? f.turnRear : f.turnFront, f.bob, 1, (-streak * i) / 4);
          lctx.drawImage(sp.canvas, pics[s].x0 * k - sp.pad, -pics[s].y1 * k - sp.pad);
          lctx.restore();
        }
      });
    }

    // Each wheel is smeared over the turn it made since the last frame, so
    // its five spokes never seem to stall or run backwards at speed: a few
    // copies round that turn, added together at a share of the light each.
    const sweepOf = (s) => (s === 0 ? 0 : ((f.speed / mm) * dt) / (s === 1 ? BIKE.rRear : BIKE.rFront));
    const blurred = (sweep) => {
      const copies = sweep > 0.02 ? BLUR : 1;
      if (copies > 1) {
        lctx.globalCompositeOperation = "lighter";
        lctx.globalAlpha = 1 / copies;
      }
      return copies;
    };

    if (!live) {
      all.forEach((set, s) => {
        const sp = spriteOf(s, k, keep, size);
        const turn = s === 1 ? f.turnRear : f.turnFront;
        const sweep = sweepOf(s);
        lctx.save();
        const copies = blurred(sweep);
        for (let i = 0; i < copies; i += 1) {
          place(lctx, s, turn - (sweep * i) / copies, f.bob, 1);
          lctx.drawImage(sp.canvas, pics[s].x0 * k - sp.pad, -pics[s].y1 * k - sp.pad);
        }
        lctx.restore();
      });
    } else {
      let index = 0;
      all.forEach((set, s) => {
        const [cx, cy] = centres[s];
        const first = index;
        const sweep = sweepOf(s);
        lctx.save();
        const copies = blurred(sweep);
        for (let cp = 0; cp < copies; cp += 1) {
          const turn = s === 0 ? 0 : (s === 1 ? f.turnRear : f.turnFront) - (sweep * cp) / copies;
          const c = Math.cos(turn);
          const sn = Math.sin(turn);
          for (let b = 0; b < BUCKETS; b += 1) {
            lctx.fillStyle = FILL[b];
            const sz = size * (0.85 + (0.4 * b) / BUCKETS);
            const hs = sz / 2;
            const cut = keep * (0.6 + (0.8 * b) / BUCKETS);
            lctx.beginPath();
            for (let i = set.start[b]; i < set.start[b + 1]; i += 1) {
              if (set.rank[i] > cut) continue;
              const j = first + i;
              let x = set.x[i];
              let y = set.y[i];
              if (turn) {
                const rx = x * c + y * sn;
                y = -x * sn + y * c;
                x = rx;
              }
              x += cx;
              y += cy;
              if (s === 0) y += f.bob + (x - pivot) * f.pitch;
              let px = baseX + x * k;
              let py = baseY - y * k;
              if (gathered < 1) {
                const g = (f.t - delay[j]) / GATHER;
                if (g <= 0) continue;
                if (g < 1) {
                  const e = 1 - easeOutCubic(g);
                  // a slight swirl on the way in
                  px += (fromX[j] * e + Math.sin(g * 5 + j) * 18 * e) * dpr;
                  py += fromY[j] * e * e * dpr;
                }
              }
              if (moving && cp === 0) {
                const sx = px / dpr + lx + ox[j];
                const sy = py / dpr + ly + oy[j];
                if (near) {
                  const dx = sx - cur[0];
                  const dy = sy - cur[1];
                  const d2 = dx * dx + dy * dy;
                  if (d2 < R * R && d2 > 0.01) {
                    const d = Math.sqrt(d2);
                    const push = (1 - d / R) ** 2 * 2600;
                    vx[j] += (dx / d) * push * dt;
                    vy[j] += (dy / d) * push * dt - push * 0.25 * dt;
                  }
                }
                if (ox[j] || oy[j] || vx[j] || vy[j]) {
                  vx[j] += (-ox[j] * 38 - vx[j] * 7.5) * dt;
                  vy[j] += (-oy[j] * 38 - vy[j] * 7.5) * dt;
                  ox[j] += vx[j] * dt;
                  oy[j] += vy[j] * dt;
                  if (Math.abs(ox[j]) + Math.abs(oy[j]) < 0.02 && Math.abs(vx[j]) + Math.abs(vy[j]) < 0.05) {
                    ox[j] = oy[j] = vx[j] = vy[j] = 0;
                  } else stirred = true;
                }
              }
              px += ox[j] * dpr;
              py += oy[j] * dpr;
              lctx.rect(px - hs, py - hs, sz, sz);
            }
            lctx.fill();
          }
        }
        lctx.restore();
        index += set.n;
      });
    }

    // The lamps it passes light the points nearest them.
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = "source-atop";
    for (const lamp of f.lamps) {
      if (lamp.power < 0.02) continue;
      const x = (lamp.x - lx) * dpr;
      const y = (lamp.y - ly) * dpr;
      const r = (BIKE.nose - BIKE.tail) * k * 0.7;
      const g = lctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,255,255,${0.75 * lamp.power})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      lctx.fillStyle = g;
      lctx.fillRect(0, 0, pw, ph);
    }
    lctx.globalCompositeOperation = "source-over";

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(layer, lx * dpr, ly * dpr);
    // The glow: the layer shrunk and laid back over itself, lighter.
    hctx.clearRect(0, 0, half.width, half.height);
    hctx.drawImage(layer, 0, 0, half.width, half.height);
    gctx.clearRect(0, 0, glow.width, glow.height);
    gctx.drawImage(half, 0, 0, glow.width, glow.height);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.5;
    ctx.drawImage(glow, lx * dpr, ly * dpr, pw, ph);
    ctx.globalAlpha = 0.28;
    ctx.drawImage(half, lx * dpr, ly * dpr, pw, ph);
    ctx.restore();

    if (f.reduced) return;
    // Dust off the trailing edges, and off the back tyre where it meets the road.
    spawn += dt * 420 * Math.sqrt(keep) * gathered * (1 + 2.5 * (f.boost || 0));
    while (spawn >= 1 && trailing.length) {
      spawn -= 1;
      const i = trailing[Math.floor(Math.random() * trailing.length)];
      const x = at + body.x[i] * mm;
      const y = roadY - (body.y[i] + f.bob + (body.x[i] - pivot) * f.pitch) * mm;
      dust.push({ x, y, vx: -f.speed * (0.02 + Math.random() * 0.12), vy: (Math.random() - 0.65) * 26, age: 0, life: 0.7 + Math.random() * 1.3, tone: 0.45 + body.tone[i] * 0.55 });
      if (Math.random() < 0.3) {
        // off the back of the rear tyre, low down
        const a = Math.PI * (1.06 + Math.random() * 0.3);
        dust.push({
          x: at + (BIKE.rear[0] + Math.cos(a) * BIKE.rRear) * mm,
          y: roadY - (BIKE.rear[1] + Math.sin(a) * BIKE.rRear) * mm,
          vx: -f.speed * (0.4 + Math.random() * 0.3),
          vy: -(8 + Math.random() * 30),
          age: 0,
          life: 0.4 + Math.random() * 0.6,
          tone: 0.3,
        });
      }
    }
    ctx.fillStyle = "#fff";
    const ds = clamp(mm * 4.4, 0.7, 1.4);
    for (let i = dust.length - 1; i >= 0; i -= 1) {
      const d = dust[i];
      d.age += dt;
      if (d.age >= d.life) {
        dust[i] = dust[dust.length - 1];
        dust.pop();
        continue;
      }
      // The air it leaves slows it to the world's pace, which runs back past the bike.
      d.vx += (-f.speed - d.vx) * (1 - Math.exp(-dt * (0.5 + d.age)));
      d.vy -= 6 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      ctx.globalAlpha = d.tone * 0.9 * (1 - d.age / d.life) ** 1.2;
      ctx.fillRect(d.x, d.y, ds, ds);
    }
    ctx.globalAlpha = 1;
  };

  return {
    draw,
    get count() {
      return total;
    },
    get busy() {
      return stirred || dust.length > 0;
    },
  };
};
