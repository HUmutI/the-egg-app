"use client";

import { useEffect, useRef } from "react";

/* #003's theme, shown on its page: a fake image model. A prompt types itself, then the egg it
   describes comes out of the noise one denoising step at a time (coarse blocks of colour and
   grain, finer and calmer each step), holds, and the next prompt starts. Each picture is drawn
   once to an offscreen canvas. */

const S = 320
// made on first use: Path2D only exists in the browser, and this module is also rendered on the server
let eggPath: Path2D | undefined
const EGG = () => (eggPath ??= new Path2D('M32 4.5C44.5 4.5 55 23 55 38c0 13.5-10 21.5-23 21.5S9 51.5 9 38C9 23 19.5 4.5 32 4.5Z'))
const INK = '#1f1722'

type Paint = (c: CanvasRenderingContext2D) => void

function egg(c: CanvasRenderingContext2D, fill: string | CanvasGradient, dx = 0, dy = 0) {
  c.save()
  c.translate(40 + dx, 30 + dy)
  c.scale(3.75, 3.75)
  c.fillStyle = fill
  c.fill(EGG())
  c.restore()
}
function outline(c: CanvasRenderingContext2D, color = INK, w = 4.2, dx = 0, dy = 0) {
  c.save()
  c.translate(40 + dx, 30 + dy)
  c.scale(3.75, 3.75)
  c.lineWidth = w / 3.75 * 2.2
  c.strokeStyle = color
  c.lineJoin = 'round'
  c.stroke(EGG())
  c.restore()
}
function clipEgg(c: CanvasRenderingContext2D) {
  c.translate(40, 30)
  c.scale(3.75, 3.75)
  c.clip(EGG())
  c.scale(1 / 3.75, 1 / 3.75)
  c.translate(-40, -30)
}
function eyes(c: CanvasRenderingContext2D, color = INK, y = 165) {
  c.fillStyle = color
  for (const x of [130, 190]) {
    c.beginPath()
    c.ellipse(x, y, 13, 17, 0, 0, Math.PI * 2)
    c.fill()
  }
}
function shadow(c: CanvasRenderingContext2D, color = 'rgba(31,23,34,0.18)') {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(160, 268, 92, 14, 0, 0, Math.PI * 2)
  c.fill()
}

const PICTURES: { prompt: string; seed: string; paint: Paint }[] = [
  {
    prompt: 'a golden egg, soft studio light, 35mm, film grain',
    seed: 'seed 003',
    paint: (c) => {
      const bg = c.createRadialGradient(160, 120, 20, 160, 160, 260)
      bg.addColorStop(0, '#fdf3d7')
      bg.addColorStop(1, '#f2d4c2')
      c.fillStyle = bg
      c.fillRect(0, 0, S, S)
      shadow(c)
      const g = c.createRadialGradient(130, 110, 10, 160, 160, 150)
      g.addColorStop(0, '#ffe08a')
      g.addColorStop(0.55, '#f6bd3a')
      g.addColorStop(1, '#e39d14')
      egg(c, g)
      c.save()
      clipEgg(c)
      c.fillStyle = 'rgba(253,243,215,0.85)'
      c.beginPath()
      c.ellipse(112, 104, 13, 26, 0.5, 0, Math.PI * 2)
      c.fill()
      c.restore()
      outline(c)
      eyes(c)
    },
  },
  {
    prompt: 'the same egg as a risograph print, pink and violet',
    seed: 'seed 1984',
    paint: (c) => {
      c.fillStyle = '#fdf8ef'
      c.fillRect(0, 0, S, S)
      egg(c, '#eed3d6', -6, 4)
      c.save()
      clipEgg(c)
      c.fillStyle = '#6a5bbf'
      for (let y = 0; y < S; y += 11) {
        for (let x = (y / 11) % 2 ? 5.5 : 0; x < S; x += 11) {
          const r = 1 + 3.6 * Math.max(0, Math.min(1, (x + y - 220) / 260))
          c.beginPath()
          c.arc(x, y, r, 0, Math.PI * 2)
          c.fill()
        }
      }
      c.restore()
      outline(c, '#b94c72', 4.2, 5, -3)
      outline(c, '#6a5bbf')
      eyes(c, '#6a5bbf')
    },
  },
  {
    prompt: 'egg at midnight, neon, synthwave, ankara skyline',
    seed: 'seed 0600',
    paint: (c) => {
      const bg = c.createLinearGradient(0, 0, 0, S)
      bg.addColorStop(0, '#221624')
      bg.addColorStop(0.62, '#4a2050')
      bg.addColorStop(1, '#221624')
      c.fillStyle = bg
      c.fillRect(0, 0, S, S)
      c.fillStyle = '#fdf3d7'
      for (const [x, y] of [[30, 30], [70, 62], [280, 40], [250, 90], [40, 120], [292, 140], [120, 24], [205, 20]]) c.fillRect(x, y, 2, 2)
      c.fillStyle = '#160d18'
      c.fillRect(0, 226, 34, 40)
      c.fillRect(30, 238, 26, 30)
      c.fillRect(262, 214, 22, 52)
      c.fillRect(281, 232, 39, 34)
      c.strokeStyle = 'rgba(226,67,170,0.7)'
      c.lineWidth = 1.5
      for (let i = 0; i < 7; i++) {
        const y = 262 + i * i * 2.2
        c.beginPath()
        c.moveTo(0, y)
        c.lineTo(S, y)
        c.stroke()
      }
      for (let i = -6; i <= 6; i++) {
        c.beginPath()
        c.moveTo(160 + i * 18, 262)
        c.lineTo(160 + i * 70, S)
        c.stroke()
      }
      egg(c, '#2a1530')
      c.save()
      c.shadowColor = '#ff5fd2'
      c.shadowBlur = 24
      outline(c, '#ff7ad9', 5)
      c.restore()
      outline(c, '#ffd1f2', 2)
      c.save()
      c.shadowColor = '#5fe1ff'
      c.shadowBlur = 16
      eyes(c, '#7ae8ff')
      c.restore()
    },
  },
  {
    prompt: 'egg cracking open, a chick peeking out, golden hour',
    seed: 'seed 0612',
    paint: (c) => {
      const bg = c.createLinearGradient(0, 0, 0, S)
      bg.addColorStop(0, '#f6c66a')
      bg.addColorStop(1, '#f2d4c2')
      c.fillStyle = bg
      c.fillRect(0, 0, S, S)
      shadow(c)
      // the chick, behind the lower shell
      c.fillStyle = '#ffe14d'
      c.beginPath()
      c.arc(160, 112, 50, 0, Math.PI * 2)
      c.fill()
      c.strokeStyle = INK
      c.lineWidth = 4
      c.stroke()
      c.fillStyle = INK
      for (const x of [143, 177]) {
        c.beginPath()
        c.arc(x, 104, 6, 0, Math.PI * 2)
        c.fill()
      }
      c.fillStyle = '#e2432a'
      c.beginPath()
      c.moveTo(151, 118)
      c.lineTo(169, 118)
      c.lineTo(160, 131)
      c.closePath()
      c.fill()
      // lower shell: the egg below a zigzag crack
      const crack = new Path2D('M0 150 L66 150 L88 132 L108 154 L130 130 L152 154 L174 128 L196 152 L218 132 L238 152 L254 138 L320 150 L320 320 L0 320 Z')
      c.save()
      c.clip(crack)
      const g = c.createRadialGradient(130, 150, 10, 160, 190, 150)
      g.addColorStop(0, '#ffe08a')
      g.addColorStop(1, '#e39d14')
      egg(c, g)
      outline(c)
      c.restore()
      c.strokeStyle = INK
      c.lineWidth = 4
      c.lineJoin = 'round'
      c.beginPath()
      c.moveTo(66, 150)
      for (const [x, y] of [[88, 132], [108, 154], [130, 130], [152, 154], [174, 128], [196, 152], [218, 132], [238, 152], [254, 138]]) c.lineTo(x, y)
      c.stroke()
      // the cap, lifted off and tilted
      c.save()
      c.translate(232, 34)
      c.rotate(0.42)
      c.translate(-160, -100)
      c.beginPath()
      c.rect(0, 0, S, 140)
      c.clip()
      egg(c, '#f4b52a')
      outline(c)
      c.restore()
    },
  },
]

function render(p: Paint) {
  const off = document.createElement('canvas')
  off.width = off.height = S
  const c = off.getContext('2d')!
  p(c)
  return c.getImageData(0, 0, S, S).data
}


export function EggDiffusion() {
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
    const out = ctx.createImageData(S, S);
    const targets = PICTURES.map((p) => render(p.paint));
    const STEPS = 30;
    let alive = true;

    const noise = () => {
      const d = out.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = Math.random() * 255;
        d[i] = v * (0.8 + Math.random() * 0.4);
        d[i + 1] = v;
        d[i + 2] = v * (0.8 + Math.random() * 0.4);
        d[i + 3] = 255;
      }
      ctx.putImageData(out, 0, 0);
    };

    const denoise = (t: Uint8ClampedArray, k: number) => {
      const e = 1 - Math.pow(1 - k, 2.2);
      const block = Math.max(1, Math.round(28 * Math.pow(1 - e, 1.6)));
      const amp = 210 * Math.pow(1 - e, 1.4);
      const mix = Math.min(1, e * 1.25);
      const d = out.data;
      for (let by = 0; by < S; by += block) {
        for (let bx = 0; bx < S; bx += block) {
          const ti = (Math.min(S - 1, by + (block >> 1)) * S + Math.min(S - 1, bx + (block >> 1))) * 4;
          const g0 = 128 + (Math.random() - 0.5) * 255;
          for (let y = by; y < Math.min(S, by + block); y++) {
            for (let x = bx; x < Math.min(S, bx + block); x++) {
              const i = (y * S + x) * 4;
              const p = block === 1 ? i : ti;
              const n = (Math.random() - 0.5) * amp;
              d[i] = t[p] * mix + g0 * (1 - mix) + n;
              d[i + 1] = t[p + 1] * mix + g0 * (1 - mix) + n;
              d[i + 2] = t[p + 2] * mix + g0 * (1 - mix) + n;
              d[i + 3] = 255;
            }
          }
        }
      }
      ctx.putImageData(out, 0, 0);
    };

    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const show = (i: number) => ctx.putImageData(new ImageData(new Uint8ClampedArray(targets[i]), S, S), 0, 0);

    (async () => {
      noise();
      for (let n = 0; alive; n++) {
        const i = n % PICTURES.length;
        const pic = PICTURES[i];
        // the last picture stays up, faded, while the next prompt types
        canvas.style.opacity = n ? "0.45" : "1";
        promptEl.textContent = "";
        for (const ch of pic.prompt) {
          if (!alive) return;
          promptEl.textContent += ch;
          await wait(ch === "," ? 120 : 18 + Math.random() * 26);
        }
        await wait(250);
        if (!alive) return;
        canvas.style.opacity = "1";
        tag.textContent = pic.seed;
        bar.style.width = "0%";
        stepEl.textContent = `step 0/${STEPS}`;
        noise();
        await wait(220);
        for (let s = 1; s <= STEPS && alive; s++) {
          denoise(targets[i], s / STEPS);
          bar.style.width = `${(s / STEPS) * 100}%`;
          stepEl.textContent = `step ${s}/${STEPS}`;
          await wait(70);
          await new Promise((r) => requestAnimationFrame(r));
        }
        if (!alive) return;
        show(i);
        await wait(2600);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <figure
      aria-label="An egg being generated from noise, one denoising step at a time"
      className="m-0 w-full max-w-[380px] rotate-[1.5deg] rounded-[24px] border-[1.5px] border-ink bg-cream p-3.5 shadow-[8px_10px_0_var(--ink)]"
    >
      <div className="mb-2.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.08em] text-ink-2">
        <span className="flex gap-1.5" aria-hidden="true">
          <i className="h-2.5 w-2.5 rounded-full border-[1.5px] border-ink bg-tomato" />
          <i className="h-2.5 w-2.5 rounded-full border-[1.5px] border-ink bg-yolk" />
          <i className="h-2.5 w-2.5 rounded-full border-[1.5px] border-ink bg-mint" />
        </span>
        <span>egg-diffusion · v003</span>
      </div>
      <p className="mb-2.5 flex min-h-[42px] items-center rounded-xl border-[1.5px] border-ink bg-white px-3 py-2 font-mono text-[12px] leading-snug">
        <span className="mr-2 font-semibold text-tomato" aria-hidden="true">›</span>
        <span ref={promptRef} />
        <span className="ml-0.5 inline-block h-4 w-[7px] shrink-0 animate-pulse bg-ink" aria-hidden="true" />
      </p>
      <div className="relative aspect-square overflow-hidden rounded-[14px] border-[1.5px] border-ink bg-[#888]">
        <canvas
          ref={canvasRef}
          width={S}
          height={S}
          className="block h-full w-full transition-opacity duration-300 [image-rendering:pixelated]"
        />
        <span
          ref={tagRef}
          className="absolute bottom-2 left-2 rounded-md bg-ink/80 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-cream"
        >
          seed 003
        </span>
      </div>
      <div className="mt-2.5 flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.08em]">
        <span className="h-2 flex-1 overflow-hidden rounded-full border-[1.5px] border-ink">
          <i ref={barRef} className="block h-full w-0 bg-yolk" />
        </span>
        <span ref={stepRef}>step 0/30</span>
      </div>
    </figure>
  );
}
