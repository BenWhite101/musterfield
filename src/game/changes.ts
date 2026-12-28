import { other, reachCells, strengthReports, roads, rowOf, groundOf } from "./engine";
import type { GameState, GodTarget, Ground, Side } from "./types";

export interface Effect { side: Side; card: string; cell: number; from: number; to: number; pushed: boolean }

export interface Changes {
  /** The god who was called on, if this was a god and not a warrior. */
  invoked: { side: Side; god: string; as: string; target: GodTarget } | null;
  /** Who was played and where they ended up, which for a marcher is further up the road. */
  played: { side: Side; card: string; cell: number } | null;
  /** How many spaces they marched after being played. */
  marched: number;
  /** Everyone a move shifted to another space. */
  moved: { cell: number; from: number }[];
  /** Spaces the new warrior's reach lands on. */
  reach: number[];
  /** What the move itself did to warriors already on the board. */
  effects: Effect[];
  /** Every number that looks different on screen, including from the weather turning. */
  shown: Effect[];
  /** Warriors removed from the board, and where they stood. `home` means back in hand, not gone for good. */
  routed: { side: Side; card: string; cell: number; home: boolean; /** Worn down to 0, and not sent running. */ fell?: boolean }[];
  /** Warriors who changed sides. `side` is who they fight for now. */
  turned: { side: Side; card: string; cell: number }[];
  /** Where anyone who came along with the new warrior is standing. */
  joined: number[];
  /** Warriors an attack did nothing to. */
  held: { side: Side; card: string; cell: number }[];
  /** Where anyone who was brought down to 0 got back up, and where the surgeon who saved them is, if one did. */
  rose: { side: Side; card: string; cell: number; by?: number }[];
  /** The card taken from the other commander's hand, if there was one. */
  plundered: string | null;
  /** Coin taken from the other commander. */
  stolen: number;
  /** Empty spaces each side has just won from the other, if the match has flags. */
  ground: Record<Side, number>;
  /** Roads that changed hands. `to` is null when a road becomes level. */
  flips: { road: number; to: Side | null }[];
}

interface Standing { side: Side; card: string; cell: number; strength: number }

function standing(s: GameState, ground: Ground): Standing[] {
  const reports = strengthReports(s.board, ground);
  return s.board.flatMap((p, cell) => (p ? [{ side: p.side, card: p.card, cell, strength: reports[cell]!.strength }] : []));
}

/**
 * Works out who is who on two boards. One side can have two of the same warrior, once someone has
 * changed sides, so anyone who stayed put is matched first and only then anyone who moved.
 */
function pair(before: Standing[], after: Standing[]) {
  const gone = new Set(before);
  const was = new Map<Standing, Standing>();
  for (const stayed of [true, false])
    for (const now of after) {
      if (was.has(now)) continue;
      const old = [...gone].find((b) => b.side === now.side && b.card === now.card && (!stayed || b.cell === now.cell));
      if (old) { was.set(now, old); gone.delete(old); }
    }
  return { was, gone: [...gone], fresh: after.filter((x) => !was.has(x)) };
}

function compare(before: Standing[], after: Standing[]): Effect[] {
  const { was } = pair(before, after);
  return after.flatMap((now) => {
    const old = was.get(now);
    if (!old || (old.strength === now.strength && old.cell === now.cell)) return [];
    return [{ side: now.side, card: now.card, cell: now.cell, from: old.strength, to: now.strength, pushed: old.cell !== now.cell }];
  });
}

const won = (before: GameState, after: GameState, side: Side) =>
  (after.flags ?? []).filter((f, x) => f === side && !after.board[x] && before.flags?.[x] === other(side)).length;

/** Compares the board either side of a move. Pure, so nothing extra has to be stored in the match. */
export function changes(before: GameState, after: GameState): Changes {
  const ground = groundOf(before);
  const event = after.events[0];
  const march = after.events.find((e) => e.type === "marched");
  const played = event?.type === "played" ? { side: event.side, card: event.card, cell: march?.type === "marched" ? march.to : event.cell } : null;
  const roadsBefore = roads(before.board, ground);
  const [old, now] = [standing(before, ground), standing(after, ground)];
  const { was, gone, fresh } = pair(old, now);
  const theft = after.events.find((e) => e.type === "stole");
  const turned = fresh.filter((f) => f.cell !== played?.cell && gone.some((g) => g.cell === f.cell && g.card === f.card));
  const count = (s: GameState, side: Side, card: string) => s.hands[side].filter((x) => x === card).length;
  // Anyone who fell as they arrived, on cursed ground, was never on the board before.
  const doomed = after.events.flatMap((e) => (e.type === "fell" && played && !after.board[e.cell] && e.cell === played.cell && e.side === played.side && e.card === played.card
    ? [{ side: e.side, card: e.card, cell: e.cell, home: false, ...(!e.routed && { fell: true }) }] : []));
  return {
    invoked: event?.type === "invoked" ? { side: event.side, god: event.god, as: event.as, target: event.target } : null,
    played,
    marched: march?.type === "marched" ? Math.abs(rowOf(march.to) - rowOf(march.from)) : 0,
    moved: [...was].flatMap(([a, b]) => (a.cell === b.cell ? [] : [{ cell: a.cell, from: b.cell }])),
    reach: played ? reachCells(played.card, played.cell, played.side, after.board) : [],
    effects: compare(old, now),
    shown: compare(old, standing(after, groundOf(after))),
    routed: gone.filter((g) => !turned.some((t) => t.cell === g.cell))
      .map(({ side, card, cell }) => ({ side, card, cell, home: count(after, side, card) > count(before, side, card), ...(after.events.some((e) => e.type === "fell" && !e.routed && e.card === card && e.side === side) && { fell: true }) })).concat(doomed),
    turned: turned.map(({ side, card, cell }) => ({ side, card, cell })),
    joined: fresh.filter((f) => f.cell !== played?.cell && !turned.includes(f)).map((f) => f.cell),
    held: after.events.flatMap((e) => (e.type === "held" ? [{ side: e.side, card: e.card, cell: e.cell }] : [])),
    rose: after.events.flatMap((e) => (e.type === "rose" && after.board[e.cell]?.card === e.card ? [{ side: e.side, card: e.card, cell: e.cell, ...(e.by !== undefined && { by: e.by }) }] : [])),
    plundered: after.events.flatMap((e) => (e.type === "plundered" ? [e.card] : [])).at(-1) ?? null,
    stolen: theft?.type === "stole" ? theft.amount : 0,
    ground: { you: won(before, after, "you"), rival: won(before, after, "rival") },
    flips: roads(after.board, ground).flatMap((s, i) => (s.holder === roadsBefore[i]!.holder ? [] : [{ road: i, to: s.holder }])),
  };
}
