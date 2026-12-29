"use client";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { battle, type BattleFx } from "@/game/battle";
import { colOf, rowOf } from "@/game/engine";
import { warrior } from "@/game/warriors";
import { god } from "@/game/gods";
import { WarriorArt } from "./art";
import { look } from "./bits";
import { colours } from "./Pantheon";
import { godPortrait } from "./portraits";
import type { MatchState } from "./useMatch";

const LASTS = 2300;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The animations for the move that has just happened, then nothing. They only play when the match
 * moves forward or a replay lands, never after an undo or because you picked up a card.
 */
export function useBattle(match: MatchState, grid: RefObject<HTMLElement | null>): BattleFx[] {
  const [fx, setFx] = useState<BattleFx[]>([]);
  const seen = useRef({ turns: -1, replay: false });

  useLayoutEffect(() => {
    const was = seen.current, turns = match.history.length;
    seen.current = { turns, replay: match.replay };
    if (match.replay || (was.turns !== turns - 1 && !(was.replay && was.turns === turns)) || turns < 2) {
      setFx((f) => (f.length ? [] : f));
      return;
    }
    if (calm()) return;
    // A replay shows the move, not the skirmish that came after it.
    const end = turns - (was.replay && turns > 2 && match.history[turns - 1]!.events[0]?.type === "skirmish" ? 1 : 0);
    const now = battle(match.history[end - 2]!, match.history[end - 1]!);
    setFx(now);
    for (const f of now) if (f.type === "shake") shake(grid.current, f.force, f.at);
  }, [match.history, match.replay, grid]);

  useEffect(() => {
    if (!fx.length) return;
    const t = setTimeout(() => setFx([]), LASTS);
    return () => clearTimeout(t);
  }, [fx]);
  return fx;
}

function shake(el: HTMLElement | null, force: number, at: number) {
  const d = [0, 1.5, 4, 8][force]!;
  el?.animate(
    [[0, 0], [-1, 0.6], [0.9, -0.7], [-0.7, -0.4], [0.5, 0.5], [-0.25, 0.2], [0, 0]].map(([x, y]) => ({ transform: `translate(${x! * d}px, ${y! * d}px)` })),
    { duration: 170 + force * 90, delay: at * 1000, easing: "ease-out" },
  );
}

/** Extra class names for warriors already on the board: who lunges, reels or slides. */
export function battleClass(fx: BattleFx[], cell: number): string {
  return fx.map((f) =>
    f.type === "lunge" && f.cell === cell ? `lunge ${f.sideways ? "barge" : f.way ? (f.way < 0 ? "turn-left" : "turn-right") : `${f.side}-lunge`} ${f.rows ? `rows-${f.rows}` : ""}`
    : f.type === "march" && f.cell === cell ? `march ${f.side}-march rows-${f.rows}`
    : f.type === "blown" && f.cell === cell ? (f.tossed ? "blown tossed" : "blown")
    : f.type === "slide" && f.cell === cell ? `slide ${f.side}-slide`
    : (f.type === "shot" || f.type === "blow") && f.to === cell ? (f.held ? "braced" : f.type === "blow" && f.late ? "struck late" : "struck")
    : "").filter(Boolean).join(" ");
}

/** How far away a warrior thrown to this space started, in spaces. */
export function blownFrom(fx: BattleFx[], cell: number): CSSProperties | undefined {
  const f = fx.find((x) => x.type === "blown" && x.cell === cell);
  return f?.type === "blown" ? ({ "--dx": colOf(f.from) - colOf(cell), "--dy": rowOf(f.from) - rowOf(cell) } as CSSProperties) : undefined;
}

/** A box exactly over one space. Moving by 100% moves by one space, whatever the screen size. */
function Over({ cell, to, className = "", children }: { cell: number; to?: number; className?: string; children?: ReactNode }) {
  const style = { "--c0": colOf(cell), "--r0": rowOf(cell), "--c1": colOf(to ?? cell), "--r1": rowOf(to ?? cell) } as CSSProperties;
  return <span className={`fx ${className}`} style={style}>{children}</span>;
}

const angle = (from: number, to: number) => (Math.atan2(rowOf(to) - rowOf(from), (colOf(to) - colOf(from)) * 0.85) * 180) / Math.PI;

function draw(f: BattleFx, i: number): ReactNode {
  switch (f.type) {
    case "shot":
      return [
        <Over key={i} cell={f.from} to={f.to} className={`shot ${f.what === "javelin" ? "arrow javelin" : f.what}`}>
          {f.what === "falcon" ? <svg viewBox="-26 -14 52 28"><path d="M-2 -3Q-9 -13 -25 -12Q-16 -7 -12 0Q-7 -1 -3 3L-5 12L0 10L5 12L3 3Q7 -1 12 0Q16 -7 25 -12Q9 -13 2 -3L0 -8Z" /></svg>
            : f.what === "arrow" || f.what === "javelin"
            ? <svg viewBox="0 0 60 16" style={{ rotate: `${angle(f.from, f.to)}deg` }}><path className="shaft" d="M6 8H50" /><path className="head" d="M46 2L59 8L46 14L49 8Z" /><path className="feather" d="M2 2H10L15 8L10 14H2L7 8Z" /></svg>
            : <svg viewBox="0 0 30 30"><circle cx="15" cy="15" r={f.what === "stone" ? 7 : f.what === "boulder" ? 13 : 12} /><path d="M9 12Q11 8 15 8" /></svg>}
        </Over>,
        f.what === "ball" && <Over key={`${i}m`} cell={f.from} className="puffs muzzle"><Puffs /></Over>,
        (f.what === "ball" || f.what === "boulder") && !f.held && <Over key={`${i}b`} cell={f.to} className="puffs blast"><Puffs /></Over>,
        f.held && <Over key={`${i}s`} cell={f.to} className="block"><Block /></Over>,
      ];
    case "blow":
      return f.held
        ? <Over key={i} cell={f.to} className="block"><Block /></Over>
        : <Over key={i} cell={f.to} className={`slash ${f.late ? "late" : ""}`}><svg viewBox="0 0 100 100"><path className="edge" d="M14 78Q58 66 88 16" pathLength="1" /><path d="M14 78Q58 66 88 16" pathLength="1" /></svg></Over>;
    case "drain":
      return [0, 1, 2].map((n) => <Over key={`${i}-${n}`} cell={f.from} to={f.to} className="drain"><i style={{ animationDelay: `${0.42 + n * 0.09}s`, marginLeft: `${(n - 1) * 9}px` }} /></Over>);
    case "tumble":
      return (
        <Over key={i} cell={f.cell} className={`tumble ${f.side}-tumble ${f.late ? "late" : ""}`}>
          <span className={`token ${look(warrior(f.card))} ${f.side}`}><WarriorArt id={f.card} /></span>
        </Over>
      );
    case "cheer":
      return <Over key={i} cell={f.cell} className="cheer"><svg viewBox="0 0 100 100"><path d="M22 70L36 52L50 70M50 60L64 42L78 60M36 40L50 22L64 40" /></svg></Over>;
    case "coins":
      return <Over key={i} cell={f.cell} className="coins">{Array.from({ length: f.count }, (_, n) => <i key={n} style={{ animationDelay: `${0.16 + n * 0.08}s`, "--x": `${(n - (f.count - 1) / 2) * 22}px` } as CSSProperties} />)}</Over>;
    case "dust":
      return <Over key={i} cell={f.cell} className="puffs dust"><Puffs /></Over>;
    case "charm":
      return <Over key={i} cell={f.cell} className="puffs charm"><Puffs /></Over>;
    case "legend":
      return <Over key={i} cell={f.cell} className="puffs legend"><Puffs /></Over>;
    case "vision":
      return <span key={i} className="vision" style={colours(god(f.god))}><img src={godPortrait(f.god)} alt="" /></span>;
    case "bolt":
      return <span key={i} className="bolt" style={{ "--c0": colOf(f.cell), "--h": rowOf(f.cell) + 0.6 } as CSSProperties}><svg viewBox="0 0 60 200" preserveAspectRatio="none"><path d="M38 0L14 84H32L10 132H28L22 200L54 112H36L56 66H38L50 0Z" /></svg></span>;
    case "beam":
      return <span key={i} className="beam" style={{ "--c0": f.road } as CSSProperties} />;
    case "gust":
      return f.cells.map((cell, n) => <Over key={`${i}-${n}`} cell={cell} className={`gust ${f.dir < 0 ? "back" : ""}`}><svg viewBox="0 0 100 100"><path d="M-20 34H54Q74 34 72 20Q66 8 54 16M-20 54H78Q98 56 94 72Q86 84 76 74M-20 74H40" pathLength="1" /></svg></Over>);
    case "crows":
      return <span key={i} className="crows" style={{ "--c0": f.road } as CSSProperties}>{Array.from({ length: 9 }, (_, n) => <svg key={n} viewBox="-26 -14 52 28" style={{ left: `${(n * 37) % 70}%`, animationDelay: `${0.5 + n * 0.09}s` }}><path d="M-2 -3Q-9 -13 -25 -12Q-16 -7 -12 0Q-7 -1 -3 3L-5 12L0 10L5 12L3 3Q7 -1 12 0Q16 -7 25 -12Q9 -13 2 -3L0 -8Z" /></svg>)}</span>;
    case "ward":
      return <Over key={i} cell={f.cell} className="block ward"><Block /></Over>;
    case "shower":
      return <span key={i} className="shower">{Array.from({ length: 34 }, (_, n) => <i key={n} style={{ left: `${(n * 61) % 104}%`, animationDelay: `${1.45 + ((n * 37) % 100) / 180}s` }} />)}</span>;
    default:
      return null;
  }
}

const Puffs = () => <>{[0, 1, 2, 3, 4, 5].map((n) => <i key={n} style={{ "--a": `${n * 60 + 15}deg` } as CSSProperties} />)}</>;
const Block = () => (
  <svg viewBox="0 0 100 100"><path className="burst" d="M50 4V18M50 82V96M4 50H18M82 50H96M17 17L27 27M73 73L83 83M83 17L73 27M27 73L17 83" /><path d="M50 24L74 32V52Q74 70 50 80Q26 70 26 52V32Z" /></svg>
);

export const Battle = ({ fx }: { fx: BattleFx[] }) => <span className="battle" aria-hidden="true">{fx.map(draw)}</span>;
