import { GODS } from "./gods";
import { bury, COLS, costlessNext, homeRow, isBarred, isProtected, isRooted, MAX_COIN, mourn, other, colOf, rowOf, rowsOf, step, skills, strengthMap, turnOf, unhurt } from "./engine";
import { onGround, warrior } from "./warriors";
import type { GameState, GodTarget, Placed, Side } from "./types";

/*
 * What each god does. Mythology mode is played on Normal's ground, so there's no weather to think about.
 * Calling on a god is free and doesn't end your turn.
 */

// Functions, not constants: the engine and this file load each other, so the board size isn't known yet up here.
const rows = (board: readonly unknown[]) => Array.from({ length: rowsOf(board) }, (_, r) => r);
const roads = () => Array.from({ length: COLS }, (_, c) => c);
const onRoad = (road: number, board: readonly unknown[]) => rows(board).map((r) => r * COLS + road);

/** Whose power a god would use right now. Only Loki uses someone else's, and has none until a god has been called on. */
export const powerOf = (s: GameState, god: string | null | undefined): string | null => (god === "loki" ? s.gods?.last ?? null : god ?? null);

/** Everything a commander could aim their god at right now. A power that needs no aim gives one empty target. */
export function godTargets(s: GameState, side: Side = turnOf(s), held = s.gods?.held[side]): GodTarget[] {
  const { board } = s;
  const god = powerOf(s, held);
  const cells = board.map((_, i) => i);
  const foes = cells.filter((i) => board[i] && board[i].side !== side);
  const mine = cells.filter((i) => board[i]?.side === side);
  // Nobody should waste a god on someone who can't be hurt, unless their power gets past that.
  const soft = foes.filter((i) => !isProtected(board, i, "fair"));
  const roadsWith = (at: number[]) => roads().filter((c) => at.some((i) => colOf(i) === c)).map((road) => ({ road }));
  switch (god) {
    case "zeus": case "susanoo": return roadsWith(soft);
    case "ra": return roadsWith([...foes, ...mine.filter((i) => board[i]!.strength < unhurt(board[i]!, "fair"))]);
    case "morrigan": return roads().map((road) => ({ road }));
    case "mars": case "amaterasu": return roadsWith(mine);
    case "athena": case "huitzilopochtli": return mine.map((cell) => ({ cell }));
    case "thor": return soft.map((cell) => ({ cell }));
    case "perun": return foes.map((cell) => ({ cell }));
    case "quetzalcoatl": return rows(board).filter((r) => soft.some((i) => rowOf(i) === r)).flatMap((row) => [{ row, dir: -1 as const }, { row, dir: 1 as const }]);
    case "veles": {
      const free = [...mine, ...soft].filter((i) => !isRooted(board, i)).sort((a, b) => a - b);
      return free.flatMap((cell, n) => free.slice(n + 1).map((swap) => ({ cell, swap })));
    }
    case "anubis": return doomed(s, side).length ? [{}] : [];
    case "odin": case "brigid": case "sun-wukong": return [{}];
    case "hades": return s.gods?.fallen?.[side].length ? [{}] : [];
    case "set": return foes.filter((i) => beside(i, board).some((x) => soft.includes(x))).map((cell) => ({ cell }));
    case "shennong": return mine.filter((cell) => tonic(s, side, cell)).map((cell) => ({ cell }));
    default: return [];
  }
}

export const sameTarget = (a: GodTarget, b: GodTarget) => a.road === b.road && a.row === b.row && a.dir === b.dir && a.cell === b.cell && a.swap === b.swap;

/** The four spaces touching this one. */
const beside = (cell: number, board: readonly unknown[]) => ([[-1, 0], [1, 0], [0, 1], [0, -1]] as const).map((o) => step(cell, o, "you", board)).filter((x) => x !== null);

/** One of your warriors after Shennong's herbs: healed, and using their skill again. Null if it would do nothing. */
function tonic(s: GameState, side: Side, cell: number) {
  const board = [...s.board];
  const events: GameState["events"] = [];
  const forge = { ...s.forge };
  const p = board[cell]!, full = unhurt(p, "fair");
  if (p.strength < full) board[cell] = { ...p, strength: full };
  const { arrive, after } = skills(s, side, board, events, { hand: s.hands[side], deck: s.decks[side], coin: s.coin[side], forge });
  arrive(cell);
  const now = after();
  const changed = board.some((q, i) => q !== s.board[i]) || now.hand.length !== s.hands[side].length || now.coin !== s.coin[side] || forge[side] !== s.forge?.[side];
  return changed ? { board, events, forge, ...now } : null;
}

/** How many Anubis takes, and how light a heart has to be. Without a cap he could empty half the field. */
const ANUBIS = { most: 2, limit: 2 };

/** Rivals Anubis would take: the weakest first, and between equals, whoever has come furthest. */
function doomed({ board }: GameState, side: Side): number[] {
  const strength = strengthMap(board, "fair");
  const far = (x: number) => Math.abs(rowOf(x) - homeRow(other(side), board));
  return board.flatMap((p, i) => (p && p.side !== side && strength[i]! <= ANUBIS.limit && !isProtected(board, i, "fair") ? [i] : []))
    .sort((a, b) => strength[a]! - strength[b]! || far(b) - far(a) || a - b).slice(0, ANUBIS.most);
}

/** What Hades sends along with whoever he lets go. */
const FARE = 2;

/** What a warrior turned by Set does to each of their neighbours. */
const STRIFE = 2;

/** Calls on the god a commander is holding. Gives back the same state if they can't. */
export function invoke(s: GameState, aim: GodTarget): GameState {
  const side = turnOf(s);
  const held = s.gods?.held[side];
  const god = powerOf(s, held);
  const target = godTargets(s, side).find((t) => sameTarget(t, aim));
  if (!s.gods || !held || !god || !target) return s;

  const foe = other(side);
  const board = [...s.board];
  const events: GameState["events"] = [{ type: "invoked", side, god: held, as: god, target }];
  const hands = { ...s.hands }, decks = { ...s.decks }, coin = { ...s.coin }, forge = { ...s.forge };
  let { rng } = s;
  const gods = {
    ...s.gods,
    held: { ...s.gods.held, [side]: null },
    spent: { ...s.gods.spent, [side]: [...s.gods.spent[side], held] },
    last: god,
    seen: { ...s.gods.seen, [side]: [] as string[] },
  };

  const change = (x: number, by: (p: Placed) => Placed) => { board[x] = by(board[x]!); };
  const isFoe = (x: number) => board[x]?.side === foe;
  const isMine = (x: number) => board[x]?.side === side;
  const exposed = (x: number) => {
    if (!isProtected(board, x, "fair")) return true;
    events.push({ type: "held", side: foe, card: board[x]!.card, cell: x });
    return false;
  };
  /** True if the blow landed. */
  const hit = (x: number, amount: number, pierce = false) => {
    if (!isFoe(x) || (!pierce && !exposed(x))) return false;
    change(x, (p) => ({ ...p, strength: p.strength - amount }));
    return true;
  };
  const heal = (x: number) => change(x, (p) => ({ ...p, strength: Math.max(p.strength, unhurt(p, "fair")) }));
  const bless = (x: number, amount: number) => change(x, (p) => ({ ...p, strength: p.strength + amount, blessed: (p.blessed ?? 0) + amount }));
  const move = (from: number, to: number) => { board[to] = board[from]!; board[from] = null; };
  const road = onRoad(target.road ?? 0, board);
  const cell = target.cell ?? 0;

  switch (god) {
    case "zeus": {
      const struck = road.filter(isFoe);
      for (const x of struck) hit(x, struck.length >= 3 ? 3 : 2);
      break;
    }
    case "odin":
      hands[side] = [...hands[side], ...decks[side].slice(0, 2)];
      decks[side] = decks[side].slice(2);
      gods.seen[side] = [...hands[foe]];
      break;
    case "ra":
      for (const x of road) if (isFoe(x)) hit(x, 1, true); else if (isMine(x)) heal(x);
      break;
    case "athena":
      for (const x of [cell, step(cell, [-1, 0], side, board), step(cell, [1, 0], side, board)])
        if (x !== null && isMine(x)) { bless(x, x === cell ? 2 : 1); change(x, (p) => ({ ...p, aegis: true })); }
      break;
    case "thor": {
      const back = step(cell, [0, 1], side, board);
      // With nowhere to go, they take the full force of it instead.
      const room = back !== null && !board[back] && !isRooted(board, cell);
      if (hit(cell, room ? 3 : 4) && room) move(cell, back);
      break;
    }
    case "anubis":
      for (const x of doomed(s, side)) {
        events.push({ type: "fell", side: foe, card: board[x]!.card, cell: x, routed: true });
        if (onGround(board[x]!.card, "fair").ability?.type === "immortal") hands[foe] = [...hands[foe], board[x]!.card];
        board[x] = null;
      }
      break;
    case "morrigan":
      gods.curses = [...gods.curses, { road: target.road!, side: foe }];
      for (const x of road) if (isFoe(x)) change(x, cursed);
      break;
    case "brigid":
      board.forEach((_, x) => { if (isMine(x)) heal(x); });
      forge[side] = (forge[side] ?? 0) + 2;
      break;
    case "perun":
      hit(cell, warrior(board[cell]!.card).kind === "heavy" ? 5 : 3, true);
      break;
    case "veles": {
      [board[cell], board[target.swap!]] = [board[target.swap!]!, board[cell]!];
      const taken = Math.min(1, coin[foe]);
      coin[foe] -= taken;
      coin[side] = Math.min(MAX_COIN, coin[side] + taken);
      if (taken) events.push({ type: "stole", side, amount: taken });
      break;
    }
    case "mars":
      // Whoever is furthest forward goes first, which makes room for the ones behind.
      for (const x of side === "you" ? road : [...road].reverse()) {
        if (!isMine(x)) continue;
        bless(x, 1);
        const up = step(x, [0, 1], side, board);
        if (up !== null && !board[up] && !isRooted(board, x)) move(x, up);
      }
      break;
    case "amaterasu":
      for (const x of road) if (isMine(x)) { heal(x); bless(x, 1); }
      break;
    case "susanoo":
      for (const x of road.filter(isFoe)) {
        if (!hit(x, 1) || isRooted(board, x)) continue;
        const open = board.flatMap((p, i) => (!p && colOf(i) !== target.road && !isBarred(board, i, foe) ? [i] : []));
        if (!open.length) continue;
        let v: number;
        [v, rng] = costlessNext(rng);
        move(x, open[Math.floor(v * open.length)]!);
      }
      break;
    case "sun-wukong":
      gods.leap = { ...gods.leap, [side]: true };
      break;
    case "quetzalcoatl": {
      const dir = target.dir!;
      const line = roads().map((c) => target.row! * COLS + c);
      for (const x of dir === 1 ? line.reverse() : line) {
        if (!hit(x, 1) || isRooted(board, x)) continue;
        const to = colOf(x) + dir;
        if (to >= 0 && to < COLS && !board[x + dir] && !isBarred(board, x + dir, foe)) move(x, x + dir);
      }
      break;
    }
    case "hades": {
      const lost = gods.fallen[side], back = lost.at(-1)!;
      gods.fallen = { ...gods.fallen, [side]: lost.slice(0, -1) };
      hands[side] = [...hands[side], back];
      coin[side] = Math.min(MAX_COIN, coin[side] + FARE);
      events.push({ type: "returned", side, card: back });
      break;
    }
    case "set":
      for (const x of beside(cell, board)) hit(x, STRIFE);
      break;
    case "shennong": {
      const now = tonic(s, side, cell)!;
      now.board.forEach((p, i) => { board[i] = p; });
      events.push(...now.events);
      [hands[side], hands[foe], decks[side], coin[side], coin[foe], forge[side]] = [now.hand, now.theirHand, now.deck, now.coin, now.theirs, now.forge[side]];
      break;
    }
    case "huitzilopochtli":
      bless(cell, 1);
      change(cell, (p) => ({ ...p, rising: (p.rising ?? 0) + 3 }));
      break;
  }

  bury(board, events, hands, "fair");
  // Using a god means the match can't end until your rival has had a chance to answer.
  return { ...s, board, hands, decks, coin, forge, rng, gods: mourn(gods, events), events, passes: 0 };
}

/** The Morrigan's mark: 1 less strength, for good. */
export const cursed = (p: Placed): Placed => ({ ...p, strength: p.strength - 1, cursed: (p.cursed ?? 0) + 1 });

export const GOD_IDS: readonly string[] = GODS.map((g) => g.id);

/** Where a leaping warrior can land: anywhere empty but the other side's own row, unless it's already in reach. */
export const canLeapTo = (cell: number, side: Side, board: readonly unknown[]) => rowOf(cell) !== homeRow(other(side), board);

/** Every space a target covers, for lighting up the board. */
export function targetCells({ road, row, cell, swap }: GodTarget, board: readonly unknown[]): number[] {
  if (road !== undefined) return onRoad(road, board);
  if (row !== undefined) return roads().map((c) => row * COLS + c);
  return [cell, swap].filter((x) => x !== undefined);
}

/**
 * What pointing at a space means for the god being aimed. Null if it means nothing. Pointing at the same row
 * twice turns the wind round, and a swap takes two goes, so the first half comes back as a target that isn't finished.
 */
export function pointAt(targets: GodTarget[], aim: GodTarget | null, at: number): GodTarget | null {
  const kind = targets[0];
  if (!kind) return null;
  let next: GodTarget;
  if (kind.road !== undefined) next = { road: colOf(at) };
  else if (kind.row !== undefined) next = { row: rowOf(at), dir: aim?.row === rowOf(at) ? (-aim.dir! as -1 | 1) : colOf(at) < COLS / 2 - 0.5 ? -1 : 1 };
  else if (kind.swap !== undefined) {
    if (!targets.some((t) => t.cell === at || t.swap === at)) return null;
    if (aim?.cell === undefined || aim.swap !== undefined) return { cell: at };
    if (aim.cell === at) return null;
    next = { cell: Math.min(aim.cell, at), swap: Math.max(aim.cell, at) };
  } else next = { cell: at };
  return targets.some((t) => sameTarget(t, next)) ? next : null;
}

/** Whether a target is ready to use, and not just the first half of a swap. */
export const isReady = (targets: GodTarget[], aim: GodTarget | null): aim is GodTarget => aim !== null && targets.some((t) => sameTarget(t, aim));
