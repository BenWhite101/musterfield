import { changes, type Changes } from "./changes";
import { targetCells } from "./powers";
import { onGround, warrior } from "./warriors";
import { blows, colOf, costOf, groundOf, preyOf, reachCells, COLS, rowOf, rowsOf, step, strengthReports } from "./engine";
import type { GameState, Offset, Side } from "./types";

/** One thing to animate. Pure data, so what happens can be tested without a screen. */
export type BattleFx =
  | { type: "shot"; what: "arrow" | "ball" | "stone" | "javelin" | "boulder" | "falcon"; from: number; to: number; held: boolean }
  | { type: "blow"; to: number; held: boolean; late?: boolean } // a sword, axe or spear landing
  | { type: "lunge"; cell: number; side: Side; sideways?: boolean; /** Off to one side: -1 is left on screen. */ way?: -1 | 1; /** How many spaces they cover, if it isn't just the one in front. */ rows?: number } // sideways barges both ways
  | { type: "drain"; from: number; to: number } // strength pulled back to its captor
  | { type: "tumble"; cell: number; card: string; side: Side; late?: boolean } // late if it was a blow struck back that did it
  | { type: "slide"; cell: number; side: Side } // pushed back; side is who was pushed
  | { type: "march"; cell: number; side: Side; rows: number } // the new warrior carrying on up the road
  | { type: "charm"; cell: number }
  | { type: "cheer"; cell: number }
  | { type: "coins"; cell: number; count: number }
  | { type: "dust"; cell: number }
  | { type: "legend"; cell: number } // a legendary warrior arriving
  | { type: "shake"; force: 1 | 2 | 3; at: number }
  | { type: "shower" }
  // Everything below is the work of a god.
  | { type: "vision"; god: string } // your god, looming over the field
  | { type: "bolt"; cell: number }
  | { type: "beam"; road: number }
  | { type: "gust"; cells: number[]; dir: -1 | 1 }
  | { type: "crows"; road: number }
  | { type: "ward"; cell: number }
  | { type: "blown"; cell: number; from: number; tossed: boolean }; // moved to another space in any direction, tumbling if they were thrown

const AHEAD: Offset = [0, 1];
const SHOOTS: Record<string, "arrow" | "ball" | "stone" | "javelin" | "boulder" | "falcon"> = {
  longbowman: "arrow", crossbowman: "arrow", "steppe-archer": "arrow", cannoneer: "ball", oda: "ball", musketeer: "ball", sapper: "ball", slinger: "stone", "horse-archer": "arrow", "javelin-thrower": "javelin", janissary: "ball", "yi-sun-sin": "ball", "spear-thrower": "javelin", redcoat: "ball", cannon: "ball", trebuchet: "boulder", falconer: "falcon",
};

/** Getting back up is a grand moment. Being patched up is a quieter one, for two. */
const comebacks = ({ rose }: Changes) => rose.flatMap((e): BattleFx[] => (e.by === undefined ? [{ type: "legend", cell: e.cell }, { type: "cheer", cell: e.cell }] : [{ type: "cheer", cell: e.by }, { type: "cheer", cell: e.cell }]));

export function battle(before: GameState, after: GameState): BattleFx[] {
  const fx: BattleFx[] = [];
  const now = changes(before, after);
  if (now.invoked) return divine(before, after, now);
  const answers = after.events.filter((e) => e.type === "answered").map((e): BattleFx => ({ type: "blow", to: e.to, held: false, late: true }));
  const struckBack = new Set(after.events.flatMap((e) => (e.type === "answered" ? [e.to] : [])));
  const fall = (r: Changes["routed"][number]): BattleFx => ({ type: "tumble", cell: r.cell, card: r.card, side: r.side, ...(struckBack.has(r.cell) && { late: true }) });
  const risen = comebacks(now);
  const began = after.events[0];
  if (began?.type === "skirmish") {
    const safe = new Set(now.held.map((h) => h.cell));
    const strikes = blows(before);
    for (const from of new Set(strikes.map((b) => b.from))) {
      const what = SHOOTS[before.board[from]!.card];
      const at = strikes.filter((b) => b.from === from).map((b) => b.to);
      // Anyone off to one side is worth turning for, and that goes for the diagonals too.
      const beside = at.every((to) => rowOf(to) === rowOf(from)) || (at.length === 1 && colOf(at[0]!) !== colOf(from));
      if (!what) fx.push({ type: "lunge", cell: from, side: began.side, ...(beside && (at.length > 1 ? { sideways: true } : { way: colOf(at[0]!) < colOf(from) ? -1 as const : 1 as const })) });
      for (const to of at) fx.push(what ? { type: "shot", what, from, to, held: safe.has(to) } : { type: "blow", to, held: safe.has(to) });
    }
    for (const cell of began.mended) fx.push({ type: "cheer", cell });
    for (const e of after.events) if (e.type === "advanced" && after.board[e.to]) fx.push({ type: "march", cell: e.to, side: e.side, rows: 1 });
    fx.push(...now.routed.map(fall));
    return [...fx, ...answers, ...risen];
  }
  const { played, marched, effects, routed, turned, joined, held, stolen } = now;
  if (played) {
    const { card, cell, side } = played;
    const { kind, ability } = onGround(card, groundOf(before));
    const at = (o: Offset) => step(cell, o, side, before.board);
    /** Every space from here to the far end of the road, nearest first. */
    const up = Array.from({ length: rowsOf(before.board) - 1 }, (_, n) => at([0, n + 1]));
    const aimedAt: (number | null)[] = (() => {
      switch (ability?.type) {
        case "smite": case "capture": case "rout": case "ransom": case "march": case "sap": case "finish": case "slay": case "topple": return [at(AHEAD)];
        case "charm": return held.map((h) => h.cell);
        case "challenge": return [...held, ...effects.filter((e) => e.side !== side && e.to < e.from), ...routed.filter((r) => r.fell)].slice(0, 1).map((e) => e.cell);
        case "swoop": return [preyOf(before.board.map((p, i) => (i === cell ? { card, side, strength: 1 } : p)), cell, side, groundOf(before))];
        case "trample": return [at(AHEAD), at([0, 2])];
        case "snipe": case "drill": case "joust": return up.filter((x) => x !== null && before.board[x] && before.board[x].side !== side).slice(0, 1);
        case "barrage": return up;
        case "longshot": return [at(AHEAD), at([0, 2])];
        case "encircle": return [at([-1, 1]), at([1, 1])];
        case "broadside": return Array.from({ length: COLS }, (_, c) => { const row = at(AHEAD); return row === null ? null : rowOf(row) * COLS + c; });
        case "volley": case "conquer": return reachCells(card, cell, side, before.board);
        default: return [];
      }
    })();
    for (const o of warrior(card).jab?.at ?? []) if (!aimedAt.includes(at(o))) aimedAt.push(at(o));
    const safe = new Set(held.map((h) => h.cell));
    // A rout only counts as a hit if it worked or was held. Otherwise the target was simply too strong.
    const hits = aimedAt.filter((x) => x !== null && before.board[x] && before.board[x].side !== side)
      .filter((x) => ability?.type !== "rout" || safe.has(x!) || routed.some((r) => r.cell === x)) as number[];

    const what = SHOOTS[card];
    if (hits.length && !what) {
      const row = Math.floor(cell / COLS);
      fx.push({ type: "lunge", cell, side, ...(hits.every((x) => Math.floor(x / COLS) === row) && { sideways: true }), ...(ability?.type === "joust" && { rows: Math.abs(rowOf(hits[0]!) - rowOf(cell)) }) });
    }
    for (const to of hits) fx.push(what ? { type: "shot", what, from: cell, to, held: safe.has(to) } : { type: "blow", to, held: safe.has(to) });
    if (ability?.type === "capture" || ability?.type === "conquer") for (const from of hits) if (!safe.has(from)) fx.push({ type: "drain", from, to: cell });
    if (marched) fx.push({ type: "march", cell, side, rows: marched });
    for (const t of turned) fx.push({ type: "charm", cell: t.cell });
    for (const x of joined) fx.push({ type: "dust", cell: x });
    if (ability?.type === "push" && !hits.length) for (const h of held) fx.push({ type: "lunge", cell, side }, { type: "blow", to: h.cell, held: true });
    fx.push(...routed.map(fall));
    for (const e of effects) {
      if (e.pushed) fx.push(...(hits.length ? [] : [{ type: "lunge" as const, cell, side }]), { type: "slide", cell: e.cell, side: e.side });
      if (e.to > e.from && e.side === side && (ability?.type === "rally" || ability?.type === "banner" || ability?.type === "beacon" || ability?.type === "standard" || ability?.type === "heal" || ability?.type === "honour" || ability?.type === "freedom")) fx.push({ type: "cheer", cell: e.cell });
    }

    const coins = ability?.type === "coin" ? ability.amount : ability?.type === "raid" || ability?.type === "ransom" ? stolen
      : ability?.type === "prospect" ? Math.max(0, after.coin[side] - before.coin[side] + costOf(before.board, side, card, before.gods?.leap[side]))
      : ability?.type === "spoils" ? reachCells(card, cell, side, before.board).filter((x) => before.board[x]?.side === side).length : 0;
    if (coins) fx.push({ type: "coins", cell, count: coins });

    if (strengthReports(after.board, groundOf(before))[cell]?.reasons.some((r) => r.from === "uprising" || r.from === "defiant" || r.from === "facing" || r.from === "surrounded" || r.from === "forged")) fx.push({ type: "cheer", cell });
    if (now.plundered) fx.push({ type: "cheer", cell });
    if (warrior(card).legendary) fx.push({ type: "legend", cell });
    if (kind === "heavy") fx.push({ type: "dust", cell });
    if ((what === "ball" || what === "boulder") && hits.length) fx.push({ type: "shake", force: card === "musketeer" || card === "janissary" || card === "redcoat" ? 1 : 3, at: 0.34 });
    else if (card === "war-elephant" || card === "hannibal" || card === "winged-hussar") fx.push({ type: "shake", force: 2, at: 0.1 });
    else if (kind === "heavy") fx.push({ type: "shake", force: 1, at: 0.1 });
  }
  if (after.events.some((e) => e.type === "weather" && e.weather === "rain")) fx.push({ type: "shower" });
  return [...fx, ...answers, ...risen];
}

/** What a god's power looks like. Their blows come from the sky, so nobody lunges. */
function divine(before: GameState, after: GameState, now: Changes): BattleFx[] {
  const { invoked, effects, routed, held, moved, stolen, rose } = now;
  const { side, god, as, target } = invoked!;
  const fx: BattleFx[] = side === "you" ? [{ type: "vision", god }] : [];
  // Someone knocked down to 0 is gone from the board, but the blow that did it still has to land.
  const fallen = routed.filter((r) => r.fell && r.side !== side).map((r) => ({ cell: r.cell, from: 1, to: 0 }))
    // So does one that left them looking just as they were, because someone patched them up.
    .concat(rose.filter((r) => r.side !== side && !effects.some((e) => e.cell === r.cell)).map((r) => ({ cell: r.cell, from: 1, to: 0 })));
  const mine = effects.filter((e) => e.side === side), theirs = [...effects.filter((e) => e.side !== side), ...fallen];
  const at = targetCells(target, before.board);
  const cheer = () => { for (const e of mine) if (e.to > e.from) fx.push({ type: "cheer", cell: e.cell }); };
  switch (as) {
    case "zeus": case "thor": case "perun":
      for (const e of theirs) fx.push({ type: "bolt", cell: e.cell }, { type: "blow", to: e.cell, held: false });
      fx.push({ type: "shake", force: as === "zeus" ? 2 : 3, at: 0.85 });
      break;
    case "ra": case "amaterasu":
      fx.push({ type: "beam", road: target.road! });
      for (const e of theirs) fx.push({ type: "blow", to: e.cell, held: false });
      cheer();
      break;
    case "huitzilopochtli": fx.push({ type: "beam", road: colOf(at[0]!) }); cheer(); break;
    case "athena": after.board.forEach((p, cell) => { if (p?.aegis && !before.board[cell]?.aegis) fx.push({ type: "ward", cell }); }); break;
    case "morrigan": fx.push({ type: "crows", road: target.road! }); break;
    case "brigid": case "mars": cheer(); break;
    case "hades": for (let road = 0; road < 5; road += 2) fx.push({ type: "crows", road }); break;
    case "set":
      fx.push({ type: "shake", force: 1, at: 0.7 });
      for (const e of theirs) fx.push({ type: "blow", to: e.cell, held: false });
      break;
    case "shennong":
      cheer();
      if (!mine.some((e) => at.includes(e.cell))) fx.push({ type: "cheer", cell: at[0]! });
      for (const e of theirs) if (e.to < e.from) fx.push({ type: "blow", to: e.cell, held: false });
      break;
    case "veles": for (const cell of at) fx.push({ type: "charm", cell }); break;
    case "susanoo": fx.push({ type: "gust", cells: at, dir: 1 }, { type: "shake", force: 1, at: 0.75 }); break;
    case "quetzalcoatl": fx.push({ type: "gust", cells: at, dir: target.dir! }); break;
  }
  for (const h of held) fx.push({ type: "blow", to: h.cell, held: true });
  for (const m of moved) fx.push({ type: "blown", ...m, tossed: as === "susanoo" || as === "quetzalcoatl" || as === "veles" });
  for (const r of routed) fx.push({ type: "tumble", cell: r.cell, card: r.card, side: r.side });
  fx.push(...comebacks(now));
  if (stolen) fx.push({ type: "coins", cell: at[0]!, count: stolen });
  return fx;
}
