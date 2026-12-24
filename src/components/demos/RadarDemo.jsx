import { useEffect, useRef, useState } from "react";
import { setFont, clamp, easeOutCubic } from "../../lib/canvas";
import { prefersReducedMotion } from "../../lib/hooks";
import { runCanvas } from "./runCanvas";

const COLS = 7;
const ROWS = 5;
const START = { x: 3.62, y: 2.2 };
const PING_MS = 1500;
const PING_EVERY_MS = 3600;

// Hearby's radar cell is a 7-character geohash: 2^18 slices of longitude by
// 2^17 of latitude, about 134 m wide and 153 m tall in Delhi.
const PRECISION = 7;
const CELL_LON = 360 / 2 ** 18;
const CELL_LAT = 180 / 2 ** 17;
const ASPECT = 134 / 153;
const ORIGIN = { lat: 28.6315, lon: 77.2167 }; // Connaught Place, New Delhi

const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";
const geohash = (lat, lon, precision) => {
  const latRange = [-90, 90];
  const lonRange = [-180, 180];
  let out = "";
  let bits = 0;
  let ch = 0;
  let even = true;
  while (out.length < precision) {
    const range = even ? lonRange : latRange;
    const value = even ? lon : lat;
    const mid = (range[0] + range[1]) / 2;
    if (value >= mid) {
      ch = (ch << 1) | 1;
      range[0] = mid;
    } else {
      ch <<= 1;
      range[1] = mid;
    }
    even = !even;
    bits += 1;
    if (bits === 5) {
      out += BASE32[ch];
      bits = 0;
      ch = 0;
    }
  }
  return out;
};

// The map's cells, centred on the cell that holds ORIGIN.
const CELL_HASHES = (() => {
  const lat0 = (Math.floor((ORIGIN.lat + 90) / CELL_LAT) + 0.5) * CELL_LAT - 90;
  const lon0 = (Math.floor((ORIGIN.lon + 180) / CELL_LON) + 0.5) * CELL_LON - 180;
  const midC = Math.floor(COLS / 2);
  const midR = Math.floor(ROWS / 2);
  return Array.from({ length: COLS * ROWS }, (_, i) => {
    const c = i % COLS;
    const r = Math.floor(i / COLS);
    return geohash(lat0 - (r - midR) * CELL_LAT, lon0 + (c - midC) * CELL_LON, PRECISION);
  });
})();

// Hearby's eight demo listeners, with the artists and genres its server gives them.
const LISTENERS = [
  { name: "Mira", cell: [2, 1], genres: ["indie", "lo-fi", "soul", "folk"], artists: ["Khruangbin", "Tame Impala", "Nujabes", "Bon Iver", "Frank Ocean", "Arooj Aftab", "Phoebe Bridgers", "The Local Train", "Prateek Kuhad", "Mac DeMarco", "Men I Trust", "Cigarettes After Sex"] },
  { name: "Kabir", cell: [3, 2], genres: ["indie", "bollywood", "folk", "pop"], artists: ["Prateek Kuhad", "The Local Train", "Anuv Jain", "When Chai Met Toast", "Ritviz", "Arijit Singh", "A.R. Rahman", "Lifafa", "Peter Cat Recording Co.", "Taba Chake"] },
  { name: "Ishaan", cell: [3, 3], genres: ["pop", "r&b"], artists: ["Taylor Swift", "Billie Eilish", "SZA", "Dua Lipa", "The Weeknd", "Olivia Rodrigo", "Sabrina Carpenter", "Arijit Singh", "Charli xcx", "Frank Ocean"] },
  { name: "Riya", cell: [4, 2], genres: ["bollywood", "punjabi", "pop"], artists: ["Arijit Singh", "A.R. Rahman", "Shreya Ghoshal", "Diljit Dosanjh", "AP Dhillon", "Pritam", "Anuv Jain", "Ritviz", "Amit Trivedi", "Sachin-Jigar"] },
  { name: "Tara", cell: [4, 3], genres: ["jazz", "indian classical", "soul", "ambient"], artists: ["Arooj Aftab", "Anoushka Shankar", "Norah Jones", "Nina Simone", "Kamasi Washington", "Bon Iver", "A.R. Rahman", "Nujabes", "Khruangbin", "Esperanza Spalding"] },
  { name: "Neel", cell: [5, 1], genres: ["alt rock", "indie", "rock"], artists: ["Arctic Monkeys", "Radiohead", "Tame Impala", "The Strokes", "The Local Train", "Thermal and a Quarter", "Phoebe Bridgers", "Mac DeMarco", "The Smiths", "Interpol"] },
  { name: "Zoya", cell: [1, 4], genres: ["electronic", "house", "techno"], artists: ["Fred again..", "Four Tet", "Jamie xx", "Ritviz", "Daft Punk", "Disclosure", "Bicep", "Caribou", "Peggy Gou", "Kaytranada"] },
  { name: "Arjun", cell: [6, 4], genres: ["desi hip hop", "hip hop", "punjabi"], artists: ["Seedhe Maut", "Divine", "Prabh Deep", "KR$NA", "Kendrick Lamar", "Travis Scott", "AP Dhillon", "Diljit Dosanjh", "Raftaar", "Hanumankind"] },
];

const YOU = {
  artists: ["Prateek Kuhad", "The Local Train", "Tame Impala", "Khruangbin", "Bon Iver", "Arooj Aftab", "Ritviz", "Frank Ocean", "Arctic Monkeys", "Fred again.."],
  genres: ["indie", "folk", "soul", "electronic"],
};

// Hearby's match score (backend/app/matching.py): set overlap, no ML.
const norm = (name) => {
  const n = name.toLowerCase().replaceAll("&", "and").split(/\s+/).filter(Boolean).join(" ");
  return n.startsWith("the ") ? n.slice(4) : n;
};

const jaccard = (a, b) => {
  if (!a.size || !b.size) return 0;
  let shared = 0;
  a.forEach((item) => { if (b.has(item)) shared += 1; });
  return shared / (a.size + b.size - shared);
};

const match = (me, them) => {
  const artists = jaccard(new Set(me.artists.map(norm)), new Set(them.artists.map(norm)));
  const genres = jaccard(new Set(me.genres.map(norm)), new Set(them.genres.map(norm)));
  return me.genres.length && them.genres.length ? 0.7 * artists + 0.3 * genres : artists;
};

const PEOPLE = LISTENERS.map((listener) => {
  const score = match(YOU, listener);
  return { ...listener, score, percent: Math.round(score * 100) };
});

const cellAt = ({ x, y }) => ({ c: clamp(Math.floor(x), 0, COLS - 1), r: clamp(Math.floor(y), 0, ROWS - 1) });

// Yours and the eight cells around it, as the server answers: best match first.
const radarFor = (cell) =>
  PEOPLE.map((person, index) => ({ person, index }))
    .filter(({ person }) => Math.max(Math.abs(person.cell[0] - cell.c), Math.abs(person.cell[1] - cell.r)) <= 1)
    .map((entry) => ({ ...entry, zone: entry.person.cell[0] === cell.c && entry.person.cell[1] === cell.r ? "Your area" : "Next area over" }))
    .sort((a, b) => b.person.score - a.person.score || a.person.name.localeCompare(b.person.name));

const MAX_ROWS = Math.max(...CELL_HASHES.map((_, i) => radarFor({ c: i % COLS, r: Math.floor(i / COLS) }).length));

// Where each listener's dot sits: the server only knows the cell, so the dot
// takes a fixed slot inside it rather than a real position.
const SLOTS = PEOPLE.map((person) => {
  const sharing = PEOPLE.filter((other) => other.cell[0] === person.cell[0] && other.cell[1] === person.cell[1]);
  return { index: sharing.indexOf(person), count: sharing.length };
});

const layout = (W, H) => {
  const pad = Math.max(14, W * 0.03);
  const top = 40;
  const availH = H - top - pad;

  if (W >= 520) {
    const cellH = Math.min(availH / ROWS, (W * 0.56 - pad) / (COLS * ASPECT));
    const cellW = cellH * ASPECT;
    const mapTop = top + (availH - cellH * ROWS) / 2;
    const listLeft = pad + cellW * COLS + Math.max(24, W * 0.05);
    return {
      pad, cellW, cellH, mapLeft: pad, mapTop, labelX: pad, listLeft, listRight: W - pad,
      listLabelY: 14, listTop: mapTop, rowH: Math.min(54, (H - pad - mapTop) / MAX_ROWS),
    };
  }

  // Narrow screens: the map on top, the list below it.
  const cellH = Math.min((W - pad * 2) / (COLS * ASPECT), (availH * 0.5) / ROWS);
  const cellW = cellH * ASPECT;
  const listLabelY = top + cellH * ROWS + 16;
  const listTop = listLabelY + 24;
  return {
    pad, cellW, cellH, mapLeft: (W - cellW * COLS) / 2, mapTop: top, labelX: pad, listLeft: pad, listRight: W - pad,
    listLabelY, listTop, rowH: Math.min(44, (H - pad - listTop) / MAX_ROWS),
  };
};

const RadarDemo = ({ compact = false }) => {
  const canvasRef = useRef(null);
  const countRef = useRef(null);
  const cellRef = useRef(null);
  const engineRef = useRef(null);
  const [visible, setVisible] = useState(false);
  const [summary, setSummary] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current;
    const reduced = prefersReducedMotion();
    const s = {
      you: { ...START },
      cell: cellAt(START),
      visible: false,
      show: 0,
      block: cellAt(START),
      rows: PEOPLE.map(() => ({ alpha: 0, rank: 0, bar: 0 })),
      targets: PEOPLE.map(() => ({ alpha: 0, rank: 0, bar: 0 })),
      empty: 1,
      emptyTarget: 1,
      message: ["You're invisible.", "Go visible to see who's around."],
      pingAt: -Infinity,
      last: performance.now(),
    };
    let geo = null;

    const apply = () => {
      const radar = s.visible ? radarFor(s.cell) : [];
      s.targets.forEach((target) => { target.alpha = 0; target.bar = 0; });
      radar.forEach(({ person, index }, rank) => {
        const target = s.targets[index];
        target.alpha = 1;
        target.rank = rank;
        target.bar = person.score;
        // A row that is appearing fades in at its place instead of sliding there.
        if (s.rows[index].alpha < 0.05) s.rows[index].rank = rank;
      });
      s.emptyTarget = radar.length ? 0 : 1;
      if (!radar.length) {
        s.message = s.visible
          ? ["Nobody visible nearby.", "Move to look somewhere else."]
          : ["You're invisible.", "Go visible to see who's around."];
      }

      countRef.current.textContent = s.visible ? radar.length : "–";
      cellRef.current.textContent = s.visible ? CELL_HASHES[s.cell.r * COLS + s.cell.c] : "Nothing";
      if (!s.visible) setSummary("You're invisible, so nobody is on your radar.");
      else if (!radar.length) setSummary("Nobody visible nearby.");
      else setSummary(`On your radar: ${radar.map(({ person, zone }) => `${person.name}, ${person.percent}% match, ${zone.toLowerCase()}`).join("; ")}.`);

      if (reduced) {
        s.rows.forEach((row, i) => Object.assign(row, s.targets[i]));
        s.empty = s.emptyTarget;
        s.show = s.visible ? 1 : 0;
        s.block = { ...s.cell };
      }
    };

    const ping = () => {
      if (reduced || !s.visible) return;
      s.pingAt = performance.now();
      runner.kick();
    };

    const settle = (value, target, dt, rate) => {
      const next = value + (target - value) * (1 - Math.exp(-rate * dt));
      return Math.abs(target - next) < 0.002 ? target : next;
    };

    const update = (now) => {
      const dt = Math.min(50, now - s.last) / 1000;
      s.last = now;
      if (reduced) return;
      s.show = settle(s.show, s.visible ? 1 : 0, dt, 9);
      s.block.c = settle(s.block.c, s.cell.c, dt, 14);
      s.block.r = settle(s.block.r, s.cell.r, dt, 14);
      s.empty = settle(s.empty, s.emptyTarget, dt, 10);
      s.rows.forEach((row, i) => {
        const target = s.targets[i];
        row.alpha = settle(row.alpha, target.alpha, dt, 10);
        row.rank = settle(row.rank, target.rank, dt, 12);
        row.bar = settle(row.bar, target.bar, dt, target.bar ? 6 : 14);
      });
    };

    const settled = () =>
      s.show === (s.visible ? 1 : 0) &&
      s.block.c === s.cell.c &&
      s.block.r === s.cell.r &&
      s.empty === s.emptyTarget &&
      s.rows.every((row, i) => row.alpha === s.targets[i].alpha && row.rank === s.targets[i].rank && row.bar === s.targets[i].bar);

    const draw = (ctx, W, H, now) => {
      geo = layout(W, H);
      const g = geo;
      const gx = (c) => g.mapLeft + c * g.cellW;
      const gy = (r) => g.mapTop + r * g.cellH;
      ctx.clearRect(0, 0, W, H);

      // Labels
      setFont(ctx, 12, 500);
      ctx.fillStyle = "#8c8c8c";
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.fillText("Map cells, about 150 m each", g.labelX, 14);
      ctx.fillText("On your radar, best match first", g.listLeft, g.listLabelY);

      // Grid
      ctx.strokeStyle = "#262626";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let c = 0; c <= COLS; c += 1) {
        const x = Math.round(gx(c)) + 0.5;
        ctx.moveTo(x, gy(0));
        ctx.lineTo(x, gy(ROWS));
      }
      for (let r = 0; r <= ROWS; r += 1) {
        const y = Math.round(gy(r)) + 0.5;
        ctx.moveTo(gx(0), y);
        ctx.lineTo(gx(COLS), y);
      }
      ctx.stroke();

      // The nine cells the server looks in: yours and the eight around it.
      if (s.show > 0.01) {
        const c0 = gx(clamp(s.block.c - 1, 0, COLS));
        const c1 = gx(clamp(s.block.c + 2, 0, COLS));
        const r0 = gy(clamp(s.block.r - 1, 0, ROWS));
        const r1 = gy(clamp(s.block.r + 2, 0, ROWS));
        ctx.globalAlpha = s.show;
        ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
        ctx.fillRect(c0, r0, c1 - c0, r1 - r0);
        ctx.strokeStyle = "#5c5c5c";
        ctx.strokeRect(Math.round(c0) + 0.5, Math.round(r0) + 0.5, Math.round(c1 - c0) - 1, Math.round(r1 - r0) - 1);

        const yx = gx(s.block.c);
        const yy = gy(s.block.r);
        ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
        ctx.fillRect(yx, yy, g.cellW, g.cellH);
        ctx.strokeStyle = "#fff";
        ctx.strokeRect(Math.round(yx) + 0.5, Math.round(yy) + 0.5, Math.round(g.cellW) - 1, Math.round(g.cellH) - 1);
        if (g.cellW >= 50) {
          setFont(ctx, 10, 500);
          ctx.fillStyle = "#a3a3a3";
          ctx.fillText(CELL_HASHES[s.cell.r * COLS + s.cell.c], yx + 5, yy + g.cellH - 15);
        }

        // Each ping reaches exactly as far as the query: one cell out.
        const p = (now - s.pingAt) / PING_MS;
        if (p >= 0 && p < 1) {
          const grow = easeOutCubic(p);
          ctx.save();
          ctx.beginPath();
          ctx.rect(gx(0), gy(0), gx(COLS) - gx(0), gy(ROWS) - gy(0));
          ctx.clip();
          ctx.globalAlpha = (1 - p) * 0.75 * s.show;
          ctx.strokeStyle = "#fff";
          ctx.strokeRect(gx(s.block.c - grow) + 0.5, gy(s.block.r - grow) + 0.5, g.cellW * (1 + 2 * grow) - 1, g.cellH * (1 + 2 * grow) - 1);
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }

      // Listeners
      const named = g.cellW >= 46;
      PEOPLE.forEach((person, i) => {
        const [c, r] = person.cell;
        const { index, count } = SLOTS[i];
        const x = named ? gx(c) + g.cellW * 0.24 : gx(c) + g.cellW / 2 + (index - (count - 1) / 2) * 9;
        const y = gy(r) + (named ? (g.cellH * (index + 1)) / (count + 1) : g.cellH * 0.64);
        const lit = s.rows[i].alpha;
        ctx.strokeStyle = "#5c5c5c";
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.stroke();
        if (lit > 0.01) {
          ctx.globalAlpha = lit;
          ctx.fillStyle = "#fff";
          ctx.beginPath();
          ctx.arc(x, y, 3.5, 0, Math.PI * 2);
          ctx.fill();
          if (named) {
            setFont(ctx, 11, 500);
            ctx.textBaseline = "middle";
            ctx.fillText(person.name, x + 7, y);
            ctx.textBaseline = "top";
          }
          ctx.globalAlpha = 1;
        }
      });

      // You
      const ux = gx(s.you.x);
      const uy = gy(s.you.y);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
      ctx.beginPath();
      ctx.arc(ux, uy, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#000";
      ctx.beginPath();
      ctx.arc(ux, uy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.3 + 0.7 * s.show;
      ctx.strokeStyle = "#fff";
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(ux, uy, 4.5, 0, Math.PI * 2);
      if (s.show > 0.5) ctx.fill();
      else ctx.stroke();
      ctx.globalAlpha = 1;

      // The list
      const listW = g.listRight - g.listLeft;
      const compact = g.rowH < 40;
      PEOPLE.forEach((person, i) => {
        const row = s.rows[i];
        if (row.alpha < 0.01) return;
        const y = g.listTop + row.rank * g.rowH;
        const zone = Math.max(Math.abs(person.cell[0] - s.cell.c), Math.abs(person.cell[1] - s.cell.r)) === 0 ? "Your area" : "Next area over";
        ctx.globalAlpha = row.alpha;

        setFont(ctx, compact ? 13 : 15, 600);
        ctx.fillStyle = "#fff";
        ctx.textAlign = "left";
        ctx.fillText(person.name, g.listLeft, y);
        const nameW = ctx.measureText(person.name).width;
        ctx.textAlign = "right";
        ctx.fillText(`${person.percent}%`, g.listRight, y);

        setFont(ctx, compact ? 11 : 12, 500);
        ctx.fillStyle = "#8c8c8c";
        ctx.textAlign = "left";
        if (compact) ctx.fillText(zone, g.listLeft + nameW + 8, y + 2);
        else ctx.fillText(zone, g.listLeft, y + 21);

        const barY = Math.round(y + (compact ? 19 : 40));
        ctx.fillStyle = "#333";
        ctx.fillRect(g.listLeft, barY, listW, 1);
        ctx.fillStyle = "#fff";
        ctx.fillRect(g.listLeft, barY - 1, listW * row.bar, 3);
      });
      ctx.globalAlpha = 1;
      ctx.textAlign = "left";

      if (s.empty > 0.01) {
        ctx.globalAlpha = s.empty;
        setFont(ctx, 14, 600);
        ctx.fillStyle = "#fff";
        ctx.fillText(s.message[0], g.listLeft, g.listTop);
        setFont(ctx, 12, 500);
        ctx.fillStyle = "#8c8c8c";
        ctx.fillText(s.message[1], g.listLeft, g.listTop + 22);
        ctx.globalAlpha = 1;
      }
    };

    const runner = runCanvas(canvas, {
      update,
      draw,
      isAnimating: () => !settled() || performance.now() - s.pingAt < PING_MS,
      onFirstVisible: () => {
        engineRef.current.setVisible(true);
        setVisible(true);
      },
    });

    const moveTo = (x, y) => {
      s.you = { x: clamp(x, 0.04, COLS - 0.04), y: clamp(y, 0.04, ROWS - 0.04) };
      const cell = cellAt(s.you);
      if (cell.c !== s.cell.c || cell.r !== s.cell.r) {
        s.cell = cell;
        apply();
        ping();
      }
      runner.kick();
    };

    // Drag or tap the map to move; arrow keys move one cell.
    let dragging = false;
    const toMap = (event) => {
      const bounds = canvas.getBoundingClientRect();
      return {
        x: (event.clientX - bounds.left - geo.mapLeft) / geo.cellW,
        y: (event.clientY - bounds.top - geo.mapTop) / geo.cellH,
      };
    };
    const onMap = ({ x, y }) => x > -0.3 && y > -0.3 && x < COLS + 0.3 && y < ROWS + 0.3;
    const onDown = (event) => {
      if (!geo) return;
      const point = toMap(event);
      if (!onMap(point)) return;
      dragging = true;
      canvas.setPointerCapture(event.pointerId);
      moveTo(point.x, point.y);
    };
    const onMove = (event) => {
      if (!geo) return;
      const point = toMap(event);
      if (dragging) moveTo(point.x, point.y);
      else canvas.style.cursor = onMap(point) ? "crosshair" : "";
    };
    const onUp = () => { dragging = false; };
    const onKey = (event) => {
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!step) return;
      event.preventDefault();
      moveTo(s.you.x + step[0], s.you.y + step[1]);
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("keydown", onKey);

    const pinger = setInterval(ping, PING_EVERY_MS);

    engineRef.current = {
      setVisible(next) {
        s.visible = next;
        apply();
        ping();
        runner.kick();
      },
    };
    apply();

    return () => {
      runner.destroy();
      clearInterval(pinger);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("keydown", onKey);
    };
  }, []);

  const toggle = () => {
    const next = !visible;
    setVisible(next);
    engineRef.current?.setVisible(next);
  };

  return (
    <figure className={`demo${compact ? " is-compact" : ""}`}>
      <div className="demo-screen">
        <canvas
          ref={canvasRef}
          className="demo-canvas demo-canvas-map"
          tabIndex={compact ? -1 : 0}
          role="img"
          aria-label="A map of 150-metre cells. Your cell and the eight around it are highlighted, and the listeners inside them are listed by how much their music overlaps with yours. Arrow keys move you one cell."
        />
      </div>
      <figcaption className="demo-panel">
        <div className="demo-readouts">
          <p><span>On your radar</span><strong ref={countRef}>–</strong></p>
          <p><span>Sent to the server</span><strong ref={cellRef}>Nothing</strong></p>
        </div>
        <p className="demo-status">{visible ? "Visible for the next hour" : "Invisible, so nobody can see you"}</p>
        <button type="button" className="button button-small" onClick={toggle}>
          {visible ? "Go invisible" : "Go visible"}
        </button>
        <p className="visually-hidden" aria-live="polite">{summary}</p>
      </figcaption>
      <p className="demo-note">
        Drag or tap the map to move around. Your browser sends only your cell&rsquo;s geohash, and the server
        answers with the people in that cell and the eight around it, ranked by Hearby&rsquo;s match score:
        70% shared artists, 30% shared genres. The listeners are Hearby&rsquo;s demo accounts, and the cells are
        real geohashes in central New Delhi.
      </p>
    </figure>
  );
};

export default RadarDemo;
