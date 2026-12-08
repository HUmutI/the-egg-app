"use client";

import { useEffect, useRef } from "react";

/* #004's theme, shown on its page: a fake robot policy. An instruction types itself, then an
   egg on tracks looks for the thing, plans a path and does it with its one arm: picks the cube
   up, shelves it, dances, brings it back down. The scene is drawn on a canvas every frame from
   a small state that the timeline tweens. */

const S = 320;
const INK = "#1f1722";
const CREAM = "#fdf8ef";
const YOLK = "#f4b52a";
const YOLK_DEEP = "#d39100";
const TOMATO = "#e2432a";
const BLUE = "#3d5bff";
const GLOW = "#7ae8ff";

// the room
const GROUND = 262;
const CUBE = 24;
const SHELF = { x: 254, y: 142, h: 7 };
// the arm: two links from the shoulder, elbow up
const SHOULDER = { x: 176, y: 190 };
const L1 = 76;
const L2 = 66;

/** Where the cube can sit: its centre and top edge, the wrist height to hover at, and the way in. */
type Spot = { x: number; top: number; hover: number; via: [number, number][] };
const FLOOR: Spot = { x: 250, top: GROUND - CUBE, hover: 204, via: [] };
// the shelf is reached from above, so the cube clears its edge
const LEDGE: Spot = { x: 280, top: SHELF.y - CUBE, hover: 100, via: [[242, 100]] };
// tucked in beside the body, clear of the floor spot
const REST: [number, number] = [214, 204];
const CARRY: [number, number] = [226, 170];

// made on first use: Path2D only exists in the browser, and this module is also rendered on the server
let eggPath: Path2D | undefined;
const EGG = () => (eggPath ??= new Path2D("M32 4.5C44.5 4.5 55 23 55 38c0 13.5-10 21.5-23 21.5S9 51.5 9 38C9 23 19.5 4.5 32 4.5Z"));

type State = {
  /** how far the robot has rolled from its mark */
  rx: number;
  /** where the wrist is headed */
  tx: number;
  ty: number;
  grip: number;
  cube: { x: number; top: number; held: boolean };
  busy: boolean;
  happy: boolean;
  /** the camera sweeping towards a point, 0 to 1 */
  scan: { k: number; x: number; y: number } | null;
  box: { x: number; y: number; w: number; h: number; label: string; a: number } | null;
  plan: [number, number][] | null;
  /** when the music started, if it's on */
  notes: number | null;
  eye: number;
};

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/** Two-link inverse kinematics, elbow up. A target out of reach is met as far as the arm goes. */
function solve(sx: number, sy: number, tx: number, ty: number) {
  const a = Math.atan2(ty - sy, tx - sx);
  const d = Math.min(L1 + L2 - 1, Math.max(L1 - L2 + 1, Math.hypot(tx - sx, ty - sy)));
  const t1 = a - Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d));
  const ex = sx + L1 * Math.cos(t1);
  const ey = sy + L1 * Math.sin(t1);
  const wx = sx + d * Math.cos(a);
  const wy = sy + d * Math.sin(a);
  return { ex, ey, wx, wy, t1, t2: Math.atan2(wy - ey, wx - ex) };
}

function link(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  c.lineCap = "round";
  for (const [w, color] of [[13, INK], [7.5, CREAM]] as const) {
    c.lineWidth = w;
    c.strokeStyle = color;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
  }
}

function joint(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = YOLK;
  c.fill();
  c.lineWidth = 2.5;
  c.strokeStyle = INK;
  c.stroke();
}

function draw(c: CanvasRenderingContext2D, st: State, now: number) {
  const bob = Math.sin(now / 600) * 1.2;
  const rx = st.rx;

  // the room: a dotted wall, a ruled floor, a shelf
  c.fillStyle = CREAM;
  c.fillRect(0, 0, S, S);
  c.fillStyle = "rgba(31,23,34,0.1)";
  for (let y = 20; y < GROUND; y += 20) for (let x = 20; x < S; x += 20) c.fillRect(x - 1, y - 1, 2, 2);
  c.fillStyle = "#f3e4bd";
  c.fillRect(0, GROUND, S, S - GROUND);
  c.strokeStyle = "rgba(31,23,34,0.28)";
  c.lineWidth = 1.5;
  c.beginPath();
  for (let x = 10; x < S; x += 20) {
    c.moveTo(x, GROUND);
    c.lineTo(x, GROUND + (x % 100 === 10 ? 9 : 5));
  }
  c.stroke();
  c.strokeStyle = INK;
  c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(0, GROUND);
  c.lineTo(S, GROUND);
  c.moveTo(S, SHELF.y + SHELF.h + 34);
  c.lineTo(SHELF.x + 28, SHELF.y + SHELF.h);
  c.stroke();
  c.fillStyle = CREAM;
  rr(c, SHELF.x, SHELF.y, S - SHELF.x + 6, SHELF.h, 2);
  c.fill();
  c.stroke();

  // the robot: tracks
  c.fillStyle = "rgba(31,23,34,0.14)";
  c.beginPath();
  c.ellipse(120 + rx, GROUND + 5, 74, 6, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = INK;
  rr(c, 62 + rx, 236, 116, 26, 13);
  c.fill();
  for (const x of [77, 106, 134, 163]) {
    c.fillStyle = CREAM;
    c.beginPath();
    c.arc(x + rx, 249, 7.5, 0, Math.PI * 2);
    c.fill();
    const a = rx / 7.5 + x;
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x + rx - Math.cos(a) * 5, 249 - Math.sin(a) * 5);
    c.lineTo(x + rx + Math.cos(a) * 5, 249 + Math.sin(a) * 5);
    c.stroke();
  }

  // antenna, lit while it works
  const lit = st.busy ? Math.floor(now / 160) % 2 === 0 : Math.floor(now / 900) % 4 === 0;
  c.strokeStyle = INK;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(120 + rx, 93 + bob);
  c.lineTo(120 + rx, 72 + bob);
  c.stroke();
  c.save();
  if (lit) {
    c.shadowColor = TOMATO;
    c.shadowBlur = 10;
  }
  c.fillStyle = lit ? TOMATO : CREAM;
  c.beginPath();
  c.arc(120 + rx, 66 + bob, 6, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.lineWidth = 2.5;
  c.stroke();

  // the shell: yolk printed a little off its outline, halftone in the shade
  c.save();
  c.translate(33.6 + rx, 79.35 + bob);
  c.scale(2.7, 2.7);
  c.save();
  c.translate(1.1, 0.8);
  c.fillStyle = YOLK;
  c.fill(EGG());
  c.restore();
  c.save();
  c.clip(EGG());
  c.scale(1 / 2.7, 1 / 2.7);
  c.fillStyle = "rgba(211,145,0,0.55)";
  for (let y = 0, row = 0; y < 165; y += 7, row++) {
    for (let x = row % 2 ? 3.5 : 0; x < 150; x += 7) {
      const r = 2.6 * Math.max(0, Math.min(1, (x + y - 175) / 110));
      if (r < 0.3) continue;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.fillStyle = "rgba(253,248,239,0.85)";
  c.beginPath();
  c.ellipse(54, 40, 8, 17, 0.45, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.lineWidth = 3.4 / 2.7;
  c.lineJoin = "round";
  c.strokeStyle = INK;
  c.stroke(EGG());
  c.restore();

  // visor and eyes: they follow the hand, blink, and smile when something worked
  c.fillStyle = INK;
  rr(c, 80 + rx, 138 + bob, 80, 34, 17);
  c.fill();
  const arm = solve(SHOULDER.x + rx, SHOULDER.y + bob, st.tx, st.ty);
  st.eye += ((st.busy ? 3 : 0) - st.eye) * 0.12;
  const ex = st.eye;
  const ey = st.busy ? Math.max(-2, Math.min(2, (arm.wy - 170) / 30)) : 0;
  const blink = now % 3400 < 130;
  c.save();
  c.shadowColor = GLOW;
  c.shadowBlur = 10;
  for (const x of [106, 134]) {
    if (st.happy) {
      c.strokeStyle = GLOW;
      c.lineWidth = 3.5;
      c.lineCap = "round";
      c.beginPath();
      c.arc(x + rx + ex, 159 + bob, 6.5, Math.PI * 1.12, Math.PI * 1.88);
      c.stroke();
    } else {
      c.fillStyle = GLOW;
      c.beginPath();
      c.ellipse(x + rx + ex, 155 + bob + ey, 6, blink ? 1 : 9, 0, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();

  // a little panel on its front
  c.fillStyle = CREAM;
  rr(c, 104 + rx, 201 + bob, 32, 14, 4);
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.stroke();
  const led = Math.floor(now / 420) % 3;
  ["#2f7d5c", YOLK_DEEP, TOMATO].forEach((color, i) => {
    c.fillStyle = st.busy && led !== i ? "rgba(31,23,34,0.22)" : color;
    c.beginPath();
    c.arc(112 + i * 8 + rx, 208 + bob, 2.1, 0, Math.PI * 2);
    c.fill();
  });

  // what the camera is doing
  if (st.scan) {
    const ox = 160 + rx;
    const oy = 155 + bob;
    const to = Math.atan2(st.scan.y - oy, st.scan.x - ox);
    const k = st.scan.k;
    const a = to + (1 - k) * Math.sin(k * Math.PI * 3) * 0.75;
    const len = Math.hypot(st.scan.x - ox, st.scan.y - oy) + 16;
    c.beginPath();
    c.moveTo(ox, oy);
    c.arc(ox, oy, len, a - 0.17, a + 0.17);
    c.closePath();
    c.fillStyle = "rgba(61,91,255,0.15)";
    c.fill();
    c.strokeStyle = "rgba(61,91,255,0.45)";
    c.lineWidth = 1;
    c.stroke();
  }

  // the cube: in the hand, or where it was put
  const cube = st.cube;
  if (cube.held) {
    cube.x = arm.wx;
    cube.top = arm.wy + 6;
  }
  c.fillStyle = TOMATO;
  rr(c, cube.x - CUBE / 2, cube.top, CUBE, CUBE, 3);
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 2.5;
  c.stroke();
  c.strokeStyle = "rgba(253,248,239,0.7)";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(cube.x - 6, cube.top + 6);
  c.lineTo(cube.x - 1, cube.top + 6);
  c.stroke();

  if (st.plan) {
    c.save();
    c.strokeStyle = BLUE;
    c.lineWidth = 1.6;
    c.setLineDash([3, 5]);
    c.beginPath();
    c.moveTo(arm.wx, arm.wy);
    for (const [x, y] of st.plan) c.lineTo(x, y);
    c.stroke();
    c.restore();
    const [gx, gy] = st.plan[st.plan.length - 1];
    c.fillStyle = BLUE;
    c.beginPath();
    c.arc(gx, gy, 2.6, 0, Math.PI * 2);
    c.fill();
  }
  if (st.box) {
    const b = st.box;
    c.save();
    c.globalAlpha = b.a;
    c.strokeStyle = BLUE;
    c.lineWidth = 1.8;
    c.setLineDash([5, 4]);
    c.strokeRect(b.x, b.y, b.w, b.h);
    c.setLineDash([]);
    c.font = "600 9px ui-monospace, SFMono-Regular, Menlo, monospace";
    // the label hangs under a box on the floor, where the arm never covers it
    const w = c.measureText(b.label).width + 8;
    const ly = b.y + b.h > GROUND ? b.y + b.h : b.y - 13;
    c.fillStyle = BLUE;
    c.fillRect(b.x + b.w - w + 1, ly, w, 13);
    c.fillStyle = CREAM;
    c.textBaseline = "middle";
    c.fillText(b.label, b.x + b.w - w + 5, ly + 7);
    c.restore();
  }

  // the arm, in front of everything: shoulder, elbow, a gripper that stays level
  link(c, SHOULDER.x + rx, SHOULDER.y + bob, arm.ex, arm.ey);
  link(c, arm.ex, arm.ey, arm.wx, arm.wy);
  joint(c, SHOULDER.x + rx, SHOULDER.y + bob, 7.5);
  joint(c, arm.ex, arm.ey, 6.5);
  const open = 34 + (CUBE - 34) * st.grip;
  c.fillStyle = INK;
  rr(c, arm.wx - 21, arm.wy - 5, 42, 9, 3);
  c.fill();
  for (const side of [-1, 1]) {
    const x = arm.wx + (side * open) / 2 + (side < 0 ? -5 : 0);
    rr(c, x, arm.wy + 2, 5, 18, 2);
    c.fill();
  }

  // music, when it dances
  if (st.notes !== null) {
    c.font = "500 19px Georgia, serif";
    c.textBaseline = "alphabetic";
    for (let i = 0; i < 3; i++) {
      const t = ((now - st.notes) / 1500 + i / 3) % 1;
      c.fillStyle = `rgba(31,23,34,${Math.sin(Math.PI * t) * 0.85})`;
      c.fillText(i % 2 ? "♫" : "♪", 112 + rx + (i - 1) * 30 + Math.sin(t * 6 + i) * 5, 54 - t * 36);
    }
  }

  return arm;
}

export function EggRobot() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const promptRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const stepRef = useRef<HTMLSpanElement>(null);
  const tagRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const promptEl = promptRef.current;
    const bar = barRef.current;
    const stepEl = stepRef.current;
    const tag = tagRef.current;
    if (!canvas || !promptEl || !bar || !stepEl || !tag) return;
    const ctx = canvas.getContext("2d")!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = canvas.height = S * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const st: State = {
      rx: 0,
      tx: REST[0],
      ty: REST[1],
      grip: 0,
      cube: { x: FLOOR.x, top: FLOOR.top, held: false },
      busy: false,
      happy: false,
      scan: null,
      box: null,
      plan: null,
      notes: null,
      eye: 0,
    };
    let alive = true;
    let seen = true;

    const deg = (r: number) => `${Math.round((r * 180) / Math.PI)}°`;
    const paint = (now: number) => {
      const arm = draw(ctx, st, now);
      const text = `θ ${deg(arm.t1)} · ${deg(arm.t2)}`;
      if (tag.textContent !== text) tag.textContent = text;
    };

    const TASKS: { prompt: string; run: () => Promise<void> }[] = [
      { prompt: "pick up the red cube", run: () => pick(FLOOR, "cube 0.97") },
      { prompt: "put it on the shelf", run: () => place(LEDGE, "shelf 0.93") },
      { prompt: "now do a little dance", run: () => dance() },
      {
        prompt: "bring the cube back down",
        run: async () => {
          stage(0, 60);
          await pick(LEDGE, "cube 0.95", false);
          stage(60, 40);
          await place(FLOOR, null);
        },
      },
    ];

    // Someone who asked for less motion gets the robot standing by, and the first instruction.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      promptEl.textContent = TASKS[0].prompt;
      paint(0);
      return;
    }

    const io = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
    });
    io.observe(canvas);
    const frame = (now: number) => {
      if (!alive) return;
      if (seen) paint(now);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);

    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
    const tween = (ms: number, f: (k: number) => void) =>
      new Promise<void>((done) => {
        const t0 = performance.now();
        const tick = (now: number) => {
          if (!alive) return done();
          // (a frame's timestamp can be a hair before the moment the tween was started)
          const k = Math.max(0, Math.min(1, (now - t0) / ms));
          f(ease(k));
          if (k < 1) requestAnimationFrame(tick);
          else done();
        };
        requestAnimationFrame(tick);
      });
    const reach = (x: number, y: number, ms: number) => {
      const x0 = st.tx;
      const y0 = st.ty;
      return tween(ms, (k) => {
        st.tx = x0 + (x - x0) * k;
        st.ty = y0 + (y - y0) * k;
      });
    };
    const grip = (to: number) => {
      const g0 = st.grip;
      return tween(240, (k) => {
        st.grip = g0 + (to - g0) * k;
      });
    };
    /** The stretch of the bar the current move fills: a task can be two moves long. */
    let from = 0;
    let span = 100;
    const stage = (start: number, length: number) => {
      from = start;
      span = length;
    };
    const phase = (label: string, pct: number) => {
      stepEl.textContent = label;
      bar.style.width = `${from + (pct * span) / 100}%`;
    };

    const see = async (spot: Spot, label: string) => {
      phase("see", 10);
      const scan = { k: 0, x: spot.x, y: spot.top + CUBE / 2 };
      st.scan = scan;
      await tween(950, (k) => {
        scan.k = k;
      });
      st.scan = null;
      const box = { x: spot.x - 18, y: spot.top - 6, w: 36, h: 36, label, a: 0 };
      st.box = box;
      await tween(200, (k) => {
        box.a = k;
      });
      await wait(320);
    };
    /** In over the spot, then straight down onto it. */
    const approach = async (spot: Spot) => {
      const way: [number, number][] = [...spot.via, [spot.x, spot.hover], [spot.x, spot.top - 6]];
      phase("plan", 28);
      st.plan = way;
      await wait(420);
      phase("reach", 46);
      for (let i = 0; i < way.length; i++) {
        await reach(way[i][0], way[i][1], i === way.length - 1 ? 420 : 620);
        st.plan = way.slice(i + 1);
      }
      st.plan = null;
    };
    /** Back up, out the way it came, and to a resting pose. */
    const retreat = async (spot: Spot, to: [number, number]) => {
      await reach(spot.x, spot.hover, 380);
      for (const [x, y] of [...spot.via].reverse()) await reach(x, y, 520);
      await reach(to[0], to[1], 600);
    };
    const cheer = async () => {
      phase("done ✓", 100);
      st.happy = true;
      await wait(850);
      st.happy = false;
    };

    async function pick(spot: Spot, label: string, last = true) {
      await see(spot, label);
      await approach(spot);
      phase("grasp", 66);
      await grip(1);
      st.cube.held = true;
      st.box = null;
      phase("lift", 84);
      await retreat(spot, CARRY);
      if (last) await cheer();
      else phase("lift", 100);
    }
    async function place(spot: Spot, label: string | null) {
      if (label) await see(spot, label);
      await approach(spot);
      phase("place", 66);
      st.cube.held = false;
      st.cube.x = spot.x;
      st.cube.top = spot.top;
      await grip(0);
      st.box = null;
      phase("retract", 84);
      await retreat(spot, REST);
      await cheer();
    }
    async function dance() {
      st.happy = true;
      st.notes = performance.now();
      // rolls back and forth with the arm pumping; the hand is kept relative to the body
      const sway = (to: number, x: number, y: number, ms: number) => {
        const r0 = st.rx;
        const x0 = st.tx - st.rx;
        const y0 = st.ty;
        return tween(ms, (k) => {
          st.rx = r0 + (to - r0) * k;
          st.tx = x0 + (x - x0) * k + st.rx;
          st.ty = y0 + (y - y0) * k;
        });
      };
      for (let i = 0; i < 4 && alive; i++) {
        phase("groove", 12 + i * 22);
        await sway(-16, 242, 138, 360);
        void grip(i % 2 ? 0 : 1);
        await sway(0, 226, 178, 360);
      }
      await grip(0);
      await sway(0, REST[0], REST[1], 420);
      st.notes = null;
      await cheer();
    }

    (async () => {
      await wait(500);
      for (let n = 0; alive; n++) {
        const task = TASKS[n % TASKS.length];
        stage(0, 100);
        phase("idle", 0);
        promptEl.textContent = "";
        for (const ch of task.prompt) {
          if (!alive) return;
          promptEl.textContent += ch;
          await wait(22 + Math.random() * 30);
        }
        await wait(320);
        if (!alive) return;
        st.busy = true;
        await task.run();
        st.busy = false;
        await wait(1300);
      }
    })();

    return () => {
      alive = false;
      io.disconnect();
    };
  }, []);

  return (
    <figure
      aria-label="An egg-shaped robot on tracks following typed instructions: it picks up a cube, puts it on a shelf, dances, and brings it back down"
      className="m-0 w-full max-w-[380px] rotate-[1.5deg] rounded-[24px] border-[1.5px] border-ink bg-cream p-3.5 shadow-[8px_10px_0_var(--ink)]"
    >
      <div className="mb-2.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.08em] text-ink-2">
        <span className="flex gap-1.5" aria-hidden="true">
          <i className="h-2.5 w-2.5 rounded-full border-[1.5px] border-ink bg-tomato" />
          <i className="h-2.5 w-2.5 rounded-full border-[1.5px] border-ink bg-yolk" />
          <i className="h-2.5 w-2.5 rounded-full border-[1.5px] border-ink bg-mint" />
        </span>
        <span>egg-robot · v004</span>
      </div>
      <p className="mb-2.5 flex min-h-[42px] items-center rounded-xl border-[1.5px] border-ink bg-white px-3 py-2 font-mono text-[12px] leading-snug">
        <span className="mr-2 font-semibold text-tomato" aria-hidden="true">›</span>
        <span ref={promptRef} />
        <span className="ml-0.5 inline-block h-4 w-[7px] shrink-0 animate-pulse bg-ink" aria-hidden="true" />
      </p>
      <div className="relative aspect-square overflow-hidden rounded-[14px] border-[1.5px] border-ink bg-cream">
        <canvas ref={canvasRef} width={S} height={S} className="block h-full w-full" />
        <span
          ref={tagRef}
          className="absolute bottom-2 left-2 rounded-md bg-ink/80 px-2 py-0.5 font-mono text-[10px] tracking-[0.08em] text-cream"
        >
          θ 0° · 0°
        </span>
      </div>
      <div className="mt-2.5 flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.08em]">
        <span className="h-2 flex-1 overflow-hidden rounded-full border-[1.5px] border-ink">
          <i ref={barRef} className="block h-full w-0 bg-yolk transition-[width] duration-300" />
        </span>
        <span ref={stepRef} className="min-w-[52px] text-right">idle</span>
      </div>
    </figure>
  );
}
