"use client";
import { useEffect, useEffectEvent, useRef } from "react";
import { sound } from "./sound";

/** When each rocket goes off, in seconds, where across the screen, and what it does. Ends on a crown. */
type Kind = "ball" | "ring" | "willow" | "crown";
const SHOW: readonly [at: number, x: number, y: number, kind: Kind, colour: number, size: number][] = [
  [0.0, 0.30, 0.30, "ball", 0, 1.1], [0.45, 0.76, 0.22, "ball", 1, 1], [0.8, 0.22, 0.62, "ball", 3, 0.9], [1.1, 0.62, 0.46, "ring", 2, 1.1],
  [1.5, 0.16, 0.20, "willow", 1, 1.1], [1.8, 0.86, 0.60, "ball", 4, 1], [2.15, 0.44, 0.17, "ball", 0, 1.1], [2.4, 0.34, 0.50, "ring", 1, 1],
  [2.75, 0.82, 0.34, "willow", 2, 1.1], [3.05, 0.14, 0.42, "ball", 4, 1], [3.3, 0.60, 0.66, "ball", 3, 1], [3.7, 0.20, 0.70, "ball", 2, 0.9],
  [3.85, 0.82, 0.72, "ball", 0, 0.9], [4.35, 0.50, 0.32, "crown", 1, 1.5], [4.6, 0.16, 0.16, "ball", 4, 0.9], [4.75, 0.84, 0.17, "ball", 2, 0.9],
  [4.95, 0.26, 0.66, "ball", 3, 0.9], [5.1, 0.76, 0.64, "ball", 0, 0.9],
];
const COLOURS = [["#6fa4ff", "#d9e7ff"], ["#ffd84a", "#fff6cf"], ["#ff6d7e", "#ffd9dd"], ["#7fe08a", "#e2ffe4"], ["#c693ff", "#f0e2ff"]] as const;
const RISE = 0.75;
const LASTS = 7.6;

/** Dots along the outline of a crown, about the middle, one unit across. */
const CROWN = (() => {
  const corners = [[-1, 0.6], [-1.05, -0.5], [-0.5, 0.05], [0, -0.85], [0.5, 0.05], [1.05, -0.5], [1, 0.6], [-1, 0.6]] as const;
  return corners.slice(1).flatMap(([x, y], i) => {
    const [px, py] = corners[i]!;
    const n = Math.round(Math.hypot(x - px, y - py) * 14);
    return Array.from({ length: n }, (_, k) => [px + ((x - px) * k) / n, py + ((y - py) * k) / n] as const);
  });
})();

/** `tx` and `ty` are where the tail ends. It chases the spark, so a fast one leaves a long streak. */
interface Spark { x: number; y: number; tx: number; ty: number; chase: number; vx: number; vy: number; age: number; life: number; drag: number; fall: number; width: number; colour: string }

/** A few seconds of fireworks over the whole screen. Taps go straight through, and also bring it to an end. */
export function Fireworks({ onDone }: { onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const done = useEffectEvent(onDone);

  useEffect(() => {
    const canvas = ref.current!.querySelector("canvas")!;
    const pen = canvas.getContext("2d");
    if (!pen) return done();
    let w = 0, h = 0;
    const fit = () => {
      const dpr = Math.min(devicePixelRatio, 2);
      [w, h] = [innerWidth, innerHeight];
      [canvas.width, canvas.height] = [w * dpr, h * dpr];
      pen.setTransform(dpr, 0, 0, dpr, 0, 0);
      pen.lineCap = "round";
    };
    fit();
    addEventListener("resize", fit);

    const sparks: Spark[] = [];
    const lit = new Set<number>();
    const reach = () => Math.min(w, h * 0.7, 640); // how wide a burst can sensibly be

    const burst = (x: number, y: number, kind: Kind, colour: number, size: number) => {
      const [main, pale] = COLOURS[colour]!;
      const r = reach() * 0.7 * size;
      const add = (vx: number, vy: number, over: Partial<Spark> = {}) =>
        sparks.push({ x, y, tx: x, ty: y, chase: 3.4, vx, vy, age: 0, life: 1.5 + Math.random() * 0.6, drag: 1.9, fall: 55, width: 2.6, colour: Math.random() < 0.25 ? pale : main, ...over });
      if (kind === "crown") {
        // No wobble in the speeds, so it holds its shape while it grows.
        for (const [cx, cy] of CROWN) add(cx * r * 0.85, cy * r * 0.85, { life: 2.4, chase: 7, drag: 2.6, fall: 14, width: 3.4 });
        for (const cx of [-1.05, 0, 1.05]) for (let i = 0; i < 7; i++) add(cx * r * 0.85 + Math.cos(i) * r * 0.07, (cx ? -0.6 : -0.97) * r * 0.85 + Math.sin(i) * r * 0.07, { life: 2.4, chase: 7, drag: 2.6, fall: 14, width: 4, colour: COLOURS[2][0] });
        return;
      }
      const n = kind === "ring" ? 48 : kind === "willow" ? 56 : 90;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * (kind === "ring" ? 0.03 : 0.2);
        const v = r * (kind === "ring" ? 1 : Math.sqrt(Math.random()) * 1.05);
        add(Math.cos(a) * v, Math.sin(a) * v, kind === "willow" ? { life: 2.3 + Math.random() * 0.6, chase: 1.7, drag: 1.7, fall: 95, width: 2 } : {});
      }
      if (kind === "ring") for (let i = 0; i < 16; i++) add(Math.cos(i * 0.39) * r * 0.35, Math.sin(i * 0.39) * r * 0.35, { colour: pale });
    };

    let frame = 0, before = 0, clock = 0;
    const draw = (now: number) => {
      const dt = before ? Math.min(0.05, (now - before) / 1000) : 0;
      before = now;
      clock += dt;
      pen.clearRect(0, 0, w, h);
      pen.globalCompositeOperation = "lighter";

      SHOW.forEach(([at, fx, fy, kind, colour, size], i) => {
        const t = clock - at;
        if (t < 0 || lit.has(i)) return;
        const x = fx * w, y = fy * h;
        if (t < RISE) {
          // The rocket, slowing as it climbs, with a tail behind it.
          const up = (k: number) => h + (y - h) * (1 - (1 - Math.max(0, k)) ** 2.2);
          pen.globalAlpha = 0.9;
          pen.strokeStyle = COLOURS[1][1];
          pen.lineWidth = 2.6;
          pen.beginPath(); pen.moveTo(x, up(t / RISE - 0.09)); pen.lineTo(x, up(t / RISE)); pen.stroke();
          return;
        }
        lit.add(i);
        burst(x, y, kind, colour, size);
        sound(kind === "crown" ? "finale" : "firework");
      });

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]!;
        s.age += dt;
        if (s.age >= s.life) { sparks.splice(i, 1); continue; }
        const slow = Math.exp(-s.drag * dt);
        s.vx *= slow;
        s.vy = s.vy * slow + s.fall * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const pull = Math.min(1, s.chase * dt);
        s.tx += (s.x - s.tx) * pull;
        s.ty += (s.y - s.ty) * pull;
        const left = 1 - s.age / s.life;
        // Twinkles as it burns out.
        const bright = Math.min(1, left * 1.7) * (left < 0.4 ? 0.6 + 0.4 * Math.sin(s.age * 40 + i) : 1);
        const line = (x: number, y: number, width: number, alpha: number) => {
          pen.globalAlpha = bright * alpha;
          pen.lineWidth = width;
          pen.beginPath(); pen.moveTo(x, y); pen.lineTo(s.x, s.y + 0.01); pen.stroke();
        };
        pen.strokeStyle = s.colour;
        line(s.tx, s.ty, s.width * 0.7, 0.45); // tail
        line(s.x, s.y, s.width * 3.6, 0.16); // glow
        line(s.x + (s.tx - s.x) * 0.3, s.y + (s.ty - s.y) * 0.3, s.width, 1); // spark
      }
      if (clock < LASTS) frame = requestAnimationFrame(draw);
      else done();
    };
    frame = requestAnimationFrame(draw);

    // Anyone in a hurry can tap. Wait a moment first, so the tap that won the match doesn't count.
    let hurry: Animation | undefined;
    const skip = () => {
      if (clock < 0.4 || hurry) return;
      hurry = ref.current?.animate({ opacity: 0 }, { duration: 300, fill: "forwards" });
      if (hurry) hurry.onfinish = () => done();
    };
    addEventListener("pointerdown", skip);
    return () => { cancelAnimationFrame(frame); removeEventListener("resize", fit); removeEventListener("pointerdown", skip); };
  }, []);

  return <div ref={ref} className="fireworks" aria-hidden="true"><canvas /></div>;
}
