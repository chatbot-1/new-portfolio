import { useEffect, useRef, useState } from "react";
import { setFont, easeInOutCubic } from "../../lib/canvas";
import { prefersReducedMotion } from "../../lib/hooks";
import { runCanvas } from "./runCanvas";

const GRADES = 84;
const COLS = 12;
const ROWS = 7;
const SPAWN_MS = 105;
// Milliseconds for each leg of a grade's trip through the pipeline.
const TO_JUDGE = 620;
const JUDGING = 240;
const TO_STORE = 300;
const TO_CELL = 520;
const TRIP = TO_JUDGE + JUDGING + TO_STORE + TO_CELL;

const STAGES = [
  { label: "Output", note: "model answer" },
  { label: "Rubric", note: "criteria" },
  { label: "Judge", note: "local, Ollama" },
  { label: "SQLite", note: "every grade" },
  { label: "Dashboard", note: "Streamlit, live" },
];

const JudgeDemo = ({ compact = false }) => {
  const canvasRef = useRef(null);
  const storedRef = useRef(null);
  const engineRef = useRef(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const reduced = prefersReducedMotion();
    const s = { start: 0, running: false, stored: 0, lastLand: 0, filled: new Array(GRADES).fill(false) };

    const layout = (W, H) => {
      const pad = Math.max(14, W * 0.03);
      const rowY = Math.round(Math.max(44, H * 0.15));
      const span = W - pad * 2;
      const box = Math.min(96, span / STAGES.length - 10);
      const nodes = STAGES.map((stage, i) => ({ ...stage, x: pad + box / 2 + (i * (span - box)) / (STAGES.length - 1) }));
      const gridTop = rowY + 64;
      const cell = Math.min((W - pad * 2) / COLS, (H - gridTop - pad) / ROWS);
      const gridLeft = (W - cell * COLS) / 2;
      return { pad, rowY, box, nodes, gridTop, cell, gridLeft };
    };

    const cellCenter = (L, i) => ({
      x: L.gridLeft + (i % COLS) * L.cell + L.cell / 2,
      y: L.gridTop + Math.floor(i / COLS) * L.cell + L.cell / 2,
    });

    // Where grade i is at time `now`, or null if not yet sent / already stored.
    const packetAt = (L, i, now) => {
      const e = now - s.start - i * SPAWN_MS;
      if (e < 0 || e >= TRIP) return null;
      const [n0, , n2, n3] = L.nodes;
      if (e < TO_JUDGE) return { x: n0.x + (n2.x - n0.x) * (e / TO_JUDGE), y: L.rowY, phase: "travel" };
      if (e < TO_JUDGE + JUDGING) return { x: n2.x, y: L.rowY, phase: "judging" };
      if (e < TO_JUDGE + JUDGING + TO_STORE) {
        const p = (e - TO_JUDGE - JUDGING) / TO_STORE;
        return { x: n2.x + (n3.x - n2.x) * p, y: L.rowY, phase: "travel" };
      }
      const p = easeInOutCubic((e - TO_JUDGE - JUDGING - TO_STORE) / TO_CELL);
      const to = cellCenter(L, i);
      return { x: n3.x + (to.x - n3.x) * p, y: L.rowY + (to.y - L.rowY) * p, phase: "store", p };
    };

    const run = () => {
      s.filled.fill(false);
      s.stored = 0;
      if (reduced) {
        s.filled.fill(true);
        s.stored = GRADES;
        storedRef.current.textContent = `${GRADES} / ${GRADES}`;
        runner.kick();
        return;
      }
      s.start = performance.now();
      s.running = true;
      setRunning(true);
      runner.kick();
    };

    const update = (now) => {
      if (!s.running) return;
      let stored = 0;
      for (let i = 0; i < GRADES; i += 1) {
        if (now - s.start - i * SPAWN_MS >= TRIP) {
          if (!s.filled[i]) s.lastLand = now;
          s.filled[i] = true;
          stored += 1;
        }
      }
      s.stored = stored;
      storedRef.current.textContent = `${stored} / ${GRADES}`;
      if (stored === GRADES) {
        s.running = false;
        setRunning(false);
      }
    };

    const drawNode = (ctx, L, node, inverted) => {
      const h = 30;
      ctx.fillStyle = inverted ? "#fff" : "#000";
      ctx.fillRect(node.x - L.box / 2, L.rowY - h / 2, L.box, h);
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1;
      ctx.strokeRect(node.x - L.box / 2 + 0.5, L.rowY - h / 2 + 0.5, L.box - 1, h - 1);
      ctx.fillStyle = inverted ? "#000" : "#fff";
      setFont(ctx, L.box < 84 ? 11 : 13, 600);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(node.label, node.x, L.rowY + 1);
      ctx.fillStyle = "#8c8c8c";
      setFont(ctx, 11, 500);
      ctx.textBaseline = "top";
      ctx.fillText(node.note, node.x, L.rowY + h / 2 + 8);
    };

    const draw = (ctx, W, H, now) => {
      const L = layout(W, H);
      ctx.clearRect(0, 0, W, H);

      // Pipeline wire, and the live read from SQLite to the dashboard.
      ctx.fillStyle = "#555";
      ctx.fillRect(L.nodes[0].x, L.rowY, L.nodes[3].x - L.nodes[0].x, 1);
      ctx.strokeStyle = "#555";
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(L.nodes[3].x, L.rowY + 0.5);
      ctx.lineTo(L.nodes[4].x, L.rowY + 0.5);
      ctx.stroke();
      ctx.setLineDash([]);

      const packets = [];
      let judging = false;
      if (s.running) {
        for (let i = 0; i < GRADES; i += 1) {
          const packet = packetAt(L, i, now);
          if (packet) {
            packets.push(packet);
            if (packet.phase === "judging") judging = true;
          }
        }
      }

      // Packets on the wire pass behind the stage boxes.
      ctx.fillStyle = "#fff";
      packets.forEach((packet) => {
        if (packet.phase === "travel") ctx.fillRect(packet.x - 2.5, packet.y - 2.5, 5, 5);
      });

      L.nodes.forEach((node, i) => {
        const inverted = (i === 2 && judging) || (i === 4 && now - s.lastLand < 90);
        drawNode(ctx, L, node, inverted);
      });

      // Stored grades
      const inset = Math.max(1.5, L.cell * 0.16);
      for (let i = 0; i < GRADES; i += 1) {
        const x = L.gridLeft + (i % COLS) * L.cell + inset / 2;
        const y = L.gridTop + Math.floor(i / COLS) * L.cell + inset / 2;
        const size = L.cell - inset;
        if (s.filled[i]) {
          ctx.fillStyle = "#fff";
          ctx.fillRect(x, y, size, size);
        } else {
          ctx.strokeStyle = "#333";
          ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
        }
      }

      // Grades dropping from SQLite into their cells.
      ctx.fillStyle = "#fff";
      packets.forEach((packet) => {
        if (packet.phase !== "store" || packet.y < L.rowY + 38) return;
        const size = 5 + (L.cell - inset - 5) * packet.p;
        ctx.fillRect(packet.x - size / 2, packet.y - size / 2, size, size);
      });
    };

    const runner = runCanvas(canvas, {
      update,
      draw,
      isAnimating: () => s.running || performance.now() - s.lastLand < 120,
      onFirstVisible: () => run(),
    });
    engineRef.current = { run };

    return () => runner.destroy();
  }, []);

  return (
    <figure className={`demo${compact ? " is-compact" : ""}`}>
      <div className="demo-screen">
        <canvas
          ref={canvasRef}
          className="demo-canvas"
          role="img"
          aria-label="Animation: 84 model answers travel through a rubric and a local judge model, and each grade is stored in SQLite for a live dashboard."
        />
      </div>
      <figcaption className="demo-panel">
        <div className="demo-readouts">
          <p><span>Grades stored</span><strong ref={storedRef}>0 / {GRADES}</strong></p>
          <p><span>API cost</span><strong>$0.00</strong></p>
        </div>
        <p className="demo-status">Everything runs on a local model.</p>
        <button type="button" className="button button-small" onClick={() => engineRef.current?.run()} disabled={running}>
          Grade the batch again
        </button>
      </figcaption>
    </figure>
  );
};

export default JudgeDemo;
