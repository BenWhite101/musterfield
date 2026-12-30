import { canLeapTo, cursed, GOD_IDS, invoke } from "./powers";
import { HEROES, WARRIORS, warrior, onGround } from "./warriors";
import type { Cell, GameAction, GameState, Ground, Horn, Mode, Offset, Pantheon, Placed, Side, Weather } from "./types";

export const COLS = 5;
export const ROWS = 4;
/** A tall field has one more row in the middle. Nothing stores which kind a match is on, because the board says. */
export const TALL_ROWS = 5;
export const rowsOf = (board: readonly unknown[]) => board.length / COLS;
export const DAYS = 4;
export const TURNS_PER_DAY = 4; // two each
export const LAST_PLY = DAYS * TURNS_PER_DAY;
export const MAX_COIN = 6;
const HAND = 6;
/** In Mythology mode the gods offer a favour each time both sides have had this many turns. */
export const FAVOUR_TURNS = 4;
/** How much less a warrior costs when Sun Wukong carries them. */
const LEAP_SAVES = 1;

export const other = (s: Side): Side => (s === "you" ? "rival" : "you");
export const colOf = (cell: number) => cell % COLS;
export const rowOf = (cell: number) => Math.floor(cell / COLS);

/* ---------- random numbers: kept in state so a match can be replayed ---------- */

export function costlessNext(rng: number): [value: number, rng: number] {
  const s = (rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s];
}

function shuffle<T>(items: readonly T[], rng: number): [T[], number] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    let v: number;
    [v, rng] = costlessNext(rng);
    const j = Math.floor(v * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return [out, rng];
}

/* ---------- derived facts: worked out from state, never stored ---------- */

const WEATHER_TABLES: Weather[][] = [
  ["dry", "rain", "dry", "rain"],
  ["dry", "rain", "rain", "dry"],
  ["dry", "dry", "rain", "rain"],
  ["rain", "dry", "rain", "dry"],
  ["rain", "dry", "dry", "rain"],
  ["rain", "rain", "dry", "dry"],
];

/**
 * Passes in a row that end a match: both sides, twice. Passing is also how you save coin, so once each isn't
 * enough. Whoever is ahead could end it the moment the other saved up.
 */
export const LAST_PASS = 4;
/** How many times a match passing also draws a commander an extra card. */
export const MUSTERS = 3;
export const isOver = (s: GameState) => (s.mode !== "weather" ? s.passes >= LAST_PASS : s.ply >= LAST_PLY);
export const dayOf = (s: GameState) =>
  s.mode !== "weather" ? 0 : Math.min(DAYS - 1, Math.floor(s.ply / TURNS_PER_DAY));
export const groundOf = (s: GameState): Ground => (s.mode !== "weather" ? s.sky ?? "fair" : s.skies[dayOf(s)]!);

/** In Weather mode the leader swaps every day, so each commander gets the last word on two horns. */
export function turnOf(s: GameState): Side {
  const leader = dayOf(s) % 2 === 0 ? s.first : other(s.first);
  return s.ply % 2 === 0 ? leader : other(leader);
}

export const hornWorth = (day: number) => (day === DAYS - 1 ? 2 : 1);
/** Every row but the two back ones: two of them, or three on a tall field. */
export const isMuddy = (cell: number, weather: Ground, board: readonly unknown[]) =>
  weather === "rain" && rowOf(cell) > 0 && rowOf(cell) < rowsOf(board) - 1;

export function step(cell: number, [across, forward]: Offset, side: Side, board: readonly unknown[]): number | null {
  const col = colOf(cell) + across;
  const row = rowOf(cell) + (side === "you" ? -forward : forward);
  return col < 0 || col >= COLS || row < 0 || row >= rowsOf(board) ? null : row * COLS + col;
}

export function reachCells(card: string, cell: number, side: Side, board: readonly unknown[]): number[] {
  return warrior(card).reach.map((o) => step(cell, o, side, board)).filter((x) => x !== null);
}

export const homeRow = (side: Side, board: readonly unknown[]) => (side === "you" ? rowsOf(board) - 1 : 0);

/** Whether a rival is holding this road shut against a commander. */
export const isBarred = (board: Cell[], cell: number, side: Side) =>
  board.some((p, i) => p && p.side !== side && colOf(i) === colOf(cell) && warrior(p.card).ability?.type === "bridge");

/** Whose flag is on each space. Null where nobody has planted one yet. */
export type Flags = (Side | null)[];

/**
 * Every space a commander can build on, unless the road is barred. With flags that's wherever theirs is flying.
 * Without them it's their own row, plus wherever their reaches land, and both sides can share a space.
 */
export function claimedCells(board: Cell[], side: Side, flags?: Flags): Set<number> {
  if (flags) {
    const mine = flags.flatMap((f, x) => (f === side && !isBarred(board, x, side) ? [x] : []));
    if (mine.some((x) => !board[x])) return new Set(mine);
    // With nowhere of their own left, they can storm any space their warriors reach, whoever's flag is on it.
    return new Set([...mine, ...board.flatMap((p, i) => (p?.side === side ? reachCells(p.card, i, side, board) : [])).filter((x) => rowOf(x) !== homeRow(other(side), board) && !isBarred(board, x, side))]);
  }
  const lit = new Set<number>();
  const home = homeRow(side, board);
  for (let c = 0; c < COLS; c++) lit.add(home * COLS + c);
  board.forEach((p, i) => {
    if (p?.side === side) reachCells(p.card, i, side, board).forEach((x) => lit.add(x));
  });
  for (const x of lit) if (isBarred(board, x, side)) lit.delete(x);
  return lit;
}

/** Empty spaces this card could go on. Nearly everyone needs a claimed one, and nobody lands on a rival's own row without reaching it. */
export function openCells(board: Cell[], side: Side, card: string, leap = false, flags?: Flags): Set<number> {
  const spaces = [...claimedCells(board, side, flags)];
  if (leap || warrior(card).ability?.type === "anywhere") spaces.push(...board.map((_, i) => i).filter((x) => canLeapTo(x, side, board)));
  return new Set(spaces.filter((x) => !board[x] && !isBarred(board, x, side)));
}

/* ---------- flags: who each space belongs to ---------- */

/** Whose row this is. Those flags never change, so nobody can be shut out of the field altogether. */
const ownerOf = (cell: number, board: readonly unknown[]): Side | null => (rowOf(cell) === homeRow("you", board) ? "you" : rowOf(cell) === homeRow("rival", board) ? "rival" : null);

/** Plants a warrior's flag on every empty space in their reach, over the top of a rival's. */
function plant(flags: Flags, board: Cell[], cell: number) {
  const p = board[cell];
  if (!p) return;
  for (const x of reachCells(p.card, cell, p.side, board)) if (!board[x] && !ownerOf(x, board) && !isBarred(board, x, p.side)) flags[x] = p.side;
}

/** Empty spaces flying a side's flag. Unlike `claimedCells`, this leaves out any they could only storm. */
export const heldGround = (s: GameState, side: Side) => (s.flags ?? []).filter((f, x) => f === side && !s.board[x] && !isBarred(s.board, x, side)).length;

/** Turns on flags for a match that's about to start. Anyone already standing has planted theirs, and nobody owns a space both sides reach. */
export function raiseFlags(s: GameState): GameState {
  const reached = (side: Side) => {
    const flags: Flags = s.board.map(() => null);
    s.board.forEach((p, i) => { if (p?.side === side) plant(flags, s.board, i); });
    return flags;
  };
  const you = reached("you"), rival = reached("rival");
  return { ...s, flags: s.board.map((p, i) => ownerOf(i, s.board) ?? p?.side ?? (you[i] && rival[i] ? null : you[i] ?? rival[i]!)) };
}

/**
 * Moves the flags after anything happens. Losing a warrior loses their space to the other side, standing on a space
 * makes it yours, and whoever was just played plants their flag on everything empty they can reach. Flags stay when
 * the warrior who planted them has gone.
 */
function plantFlags(before: GameState, after: GameState): GameState {
  if (!before.flags) return after;
  const { board, events } = after;
  const flags = [...before.flags];
  for (const e of events) if (e.type === "fell" && !board[e.cell]) flags[e.cell] = other(e.side);
  // Sent back to hand by Saladin, which gives up their space just the same.
  before.board.forEach((p, i) => { if (p && !board[i] && !board.some((q) => q?.card === p.card && q.side === p.side)) flags[i] = other(p.side); });
  board.forEach((p, i) => { if (p) flags[i] = p.side; });
  const played = events[0];
  if (played?.type === "played") {
    const march = events.find((e) => e.type === "marched");
    const at = march?.type === "marched" ? march.to : played.cell;
    if (board[at]?.card === played.card) plant(flags, board, at);
    // Anyone who came along plants theirs too.
    board.forEach((p, i) => { if (p && i !== at && !before.board[i] && warrior(p.card).lookalike) plant(flags, board, i); });
  }
  return { ...after, flags: flags.map((f, i) => ownerOf(i, board) ?? f) };
}

/** What a card costs a commander right now. */
export function costOf(board: Cell[], side: Side, card: string, leap = false): number {
  const off = board.reduce((sum, p) => {
    const a = p?.side === side ? warrior(p.card).ability : undefined;
    return sum + (a?.type === "discount" ? a.amount : 0);
  }, 0);
  return Math.max(1, warrior(card).cost - off - (leap ? LEAP_SAVES : 0));
}

export interface StrengthReason {
  /** The warrior causing it, or what happened to them. */
  from: Placed | "weather" | "hurt" | "captured" | "charge" | "alone" | "uprising" | "defiant" | "forged" | "facing" | "surrounded" | "honoured" | "blessed" | "cursed" | "spirits" | "trophies" | "table";
  amount: number;
}

export interface StrengthReport {
  strength: number;
  /** A heavy warrior in mud gives nothing, whatever else is going on. */
  bogged: boolean;
  /** Everything pushing the number up or down, in the order the rules apply it. */
  reasons: StrengthReason[];
}

const BESIDE: readonly Offset[] = [[-1, 0], [1, 0]];
const DIAGONAL: readonly Offset[] = [[-1, 1], [1, 1], [-1, -1], [1, -1]];
const AROUND: readonly Offset[] = [...BESIDE, [0, 1], [0, -1]];
const TOUCHING: readonly Offset[] = [...AROUND, ...DIAGONAL];

/** What a warrior has before any damage: their own strength, plus anything they were given for good. */
export const unhurt = (p: Placed, ground: Ground) =>
  onGround(p.card, ground).strength + (p.forged ?? 0) + (p.honoured ?? 0) + (p.blessed ?? 0) + (p.spirits ?? 0) - (p.cursed ?? 0);

/** Allies standing at these offsets from a space. */
function alliesAt(board: Cell[], cell: number, side: Side, offsets: readonly Offset[]) {
  return offsets.flatMap((o) => {
    const at = step(cell, o, side, board);
    const p = at === null ? null : board[at];
    return p?.side === side ? [{ cell: at!, ally: p }] : [];
  });
}

function isBogged(board: Cell[], p: Placed, cell: number, ground: Ground) {
  const { kind, mudproof } = warrior(p.card);
  return kind === "heavy" && !mudproof && isMuddy(cell, ground, board);
}

/** Whether attacks do nothing to whoever is here: their own skill, a guard beside them, or a fortress on their road. */
export function isProtected(board: Cell[], cell: number, ground: Ground): boolean {
  const p = board[cell];
  if (!p) return false;
  if (p.aegis || onGround(p.card, ground).ability?.type === "unshakeable") return true;
  if (board.some((q, j) => q?.side === p.side && colOf(j) === colOf(cell) && onGround(q.card, ground).ability?.type === "fortress" && !isBogged(board, q, j, ground))) return true;
  // Someone with a shield covers the spaces either side and the one behind, so they could be beside this warrior or just in front.
  return alliesAt(board, cell, p.side, [...BESIDE, [0, 1]]).some(({ ally, cell: at }) =>
    onGround(ally.card, ground).ability?.type === "guard" && !isBogged(board, ally, at, ground));
}

/** Whether whoever is here is too big to be shifted to another space. */
export const isRooted = (board: Cell[], cell: number) => !!board[cell] && !!warrior(board[cell].card).rooted;

/** Works out each warrior's strength and keeps the reasons, so the screen can explain any number. */
export function strengthReports(board: Cell[], weather: Ground): (StrengthReport | null)[] {
  const reports = board.map((p, i): StrengthReport | null => {
    if (!p) return null;
    const { kind, ability } = onGround(p.card, weather);
    const strength = unhurt(p, weather);
    const muddy = isMuddy(i, weather, board);
    const reasons: StrengthReason[] = [];
    if (p.forged) reasons.push({ from: "forged", amount: p.forged });
    if (p.honoured) reasons.push({ from: "honoured", amount: p.honoured });
    if (p.blessed) reasons.push({ from: "blessed", amount: p.blessed });
    if (p.spirits) reasons.push({ from: ability?.type === "trophies" ? "trophies" : "spirits", amount: p.spirits });
    if (p.cursed) reasons.push({ from: "cursed", amount: -p.cursed });
    if (p.strength < strength) reasons.push({ from: "hurt", amount: p.strength - strength });
    if (p.strength > strength) reasons.push({ from: ability?.type === "charge" ? "charge" : "captured", amount: p.strength - strength });
    if (muddy && kind === "nimble") reasons.push({ from: "weather", amount: 2 });
    return { strength: 0, bogged: isBogged(board, p, i, weather), reasons };
  });

  board.forEach((p, i) => {
    if (!p) return;
    const a = onGround(p.card, weather).ability;
    const own = reports[i]!.reasons;
    if (a?.type === "phalanx") for (const { ally } of alliesAt(board, i, p.side, BESIDE)) own.push({ from: ally, amount: a.amount });
    if (a?.type === "loyal") {
      const lord = alliesAt(board, i, p.side, AROUND).find(({ ally }) => a.to.includes(ally.card));
      if (lord) own.push({ from: lord.ally, amount: a.amount });
    }
    if (a?.type === "alone" && !board.some((q, j) => j !== i && q?.side === p.side && colOf(j) === colOf(i)))
      own.push({ from: "alone", amount: a.amount });
    if (a?.type === "freedom") board.forEach((q, j) => {
      if (q?.side === p.side && j !== i && warrior(q.card).cost === 1) reports[j]!.reasons.push({ from: p, amount: a.amount });
    });
    if (a?.type === "facing") {
      const front = step(i, [0, 1], p.side, board);
      if (front !== null && board[front] && board[front].side !== p.side) own.push({ from: "facing", amount: a.amount });
    }
    if (a?.type === "surrounded") {
      const foes = TOUCHING.map((o) => step(i, o, p.side, board)).filter((x) => x !== null && board[x] && board[x].side !== p.side).length;
      if (foes) own.push({ from: "surrounded", amount: foes * a.amount });
    }
    if (a?.type === "defiant") {
      const foes = board.filter((q, j) => q && q.side !== p.side && colOf(j) === colOf(i)).length;
      if (foes) own.push({ from: "defiant", amount: foes * a.amount });
    }
    if (a?.type === "banner" || a?.type === "standard") board.forEach((q, j) => {
      if (q?.side === p.side && j !== i && (a.type === "banner" || colOf(j) === colOf(i))) reports[j]!.reasons.push({ from: p, amount: a.amount });
    });
    if (a?.type === "roundTable") {
      const seated = alliesAt(board, i, p.side, AROUND);
      for (const { cell } of seated) reports[cell]!.reasons.push({ from: p, amount: a.amount });
      if (seated.length) own.push({ from: "table", amount: seated.length * a.amount });
    }
    if (a?.type === "beacon") for (const { cell } of alliesAt(board, i, p.side, DIAGONAL)) reports[cell]!.reasons.push({ from: p, amount: a.amount });
    if (a?.type === "uprising") {
      const joined = new Set(board.flatMap((q, j) => (q?.side === p.side && colOf(j) !== colOf(i) ? [colOf(j)] : []))).size;
      if (joined) own.push({ from: "uprising", amount: joined * a.amount });
    }
    if (a?.type !== "rally" && a?.type !== "hinder") return;
    for (const x of reachCells(p.card, i, p.side, board)) {
      const target = board[x];
      if (!target) continue;
      if (a.type === "rally" && target.side === p.side) reports[x]!.reasons.push({ from: p, amount: a.amount });
      if (a.type === "hinder" && target.side !== p.side && !target.aegis) reports[x]!.reasons.push({ from: p, amount: -a.amount });
    }
  });

  reports.forEach((r, i) => {
    if (!r || r.bogged) return;
    r.strength = Math.max(0, r.reasons.reduce((sum, x) => sum + x.amount, onGround(board[i]!.card, weather).strength));
  });
  return reports;
}

/** The rival a falcon goes for: the nearest on either diagonal ahead, and the stronger of two as near as each other. */
export function preyOf(board: Cell[], cell: number, side: Side, ground: Ground): number | null {
  const strength = strengthMap(board, ground);
  for (let n = 1; n < rowsOf(board); n++) {
    const [prey] = ([[-n, n], [n, n]] as const).map((o) => step(cell, o, side, board)).filter((x) => x !== null && board[x] && board[x].side !== side).sort((x, y) => strength[y!]! - strength[x!]!);
    if (prey !== undefined) return prey;
  }
  return null;
}

export const strengthMap = (board: Cell[], weather: Ground): number[] =>
  strengthReports(board, weather).map((r) => r?.strength ?? 0);

export interface Road { you: number; rival: number; holder: Side | null }

export function roads(board: Cell[], weather: Ground): Road[] {
  const strength = strengthMap(board, weather);
  return Array.from({ length: COLS }, (_, c) => {
    const sum = { you: 0, rival: 0 };
    for (let r = 0; r < rowsOf(board); r++) {
      const p = board[r * COLS + c];
      if (p) sum[p.side] += strength[r * COLS + c]!;
    }
    return { ...sum, holder: sum.you === sum.rival ? null : sum.you > sum.rival ? "you" : "rival" };
  });
}

/** Weather mode adds up the horns so far. Normal mode is the score if the match stopped now. */
export function points(s: GameState): Record<Side, number> {
  const p = { you: 0, rival: 0 };
  if (s.mode !== "weather") {
    for (const x of roads(s.board, groundOf(s))) if (x.holder) p[x.holder] += x[x.holder];
    return p;
  }
  for (const b of s.horns) for (const h of b.held) if (h) p[h] += b.worth;
  return p;
}

export function legalMoves(s: GameState): Extract<GameAction, { type: "PLAY_CARD" }>[] {
  if (isOver(s)) return [];
  const side = turnOf(s);
  return s.hands[side]
    .filter((card) => costOf(s.board, side, card, s.gods?.leap[side]) <= s.coin[side])
    .flatMap((card) => [...openCells(s.board, side, card, s.gods?.leap[side], s.flags)].map((cell) => ({ type: "PLAY_CARD" as const, card, cell })));
}

/** Extra coin a commander's earners make each turn. One who is bogged down brings nothing. */
export function incomeOf(board: Cell[], side: Side, ground: Ground): number {
  const reports = strengthReports(board, ground);
  return board.reduce((sum, p, i) => {
    const a = p?.side === side && !reports[i]!.bogged ? onGround(p.card, ground).ability : undefined;
    return sum + (a?.type === "income" ? a.amount : 0);
  }, 0);
}

/** The count of passes if whoever's turn it is passes now. With no space or god left for anyone, there's no point going round again. */
const passesAfter = (s: GameState) => (s.passes >= 1 && stuck(s, "you") && stuck(s, "rival") ? LAST_PASS : s.passes + 1);

/** How many more passes would draw a card for whoever's turn it is. The pass that ends a match never does. */
export function mustersLeft(s: GameState): number {
  if (isOver({ ...s, passes: passesAfter(s), ply: s.ply + 1 })) return 0;
  const side = turnOf(s);
  return Math.min(MUSTERS - (s.mustered?.[side] ?? 0), s.decks[side].length);
}

/* ---------- the reducer ---------- */

function startTurn(s: GameState): GameState {
  if (isOver(s)) return s;
  const side = turnOf(s);
  const [card, ...rest] = s.decks[side];
  // Athena's shield comes down, and whoever Huitzilopochtli chose grows.
  const board = !s.gods ? s.board : s.board.map((p) => {
    if (p?.side !== side || (!p.aegis && !p.rising)) return p;
    const { aegis: _, ...rest } = p;
    return p.rising ? { ...rest, strength: p.strength + 1, blessed: (p.blessed ?? 0) + 1, rising: p.rising - 1 } : rest;
  });
  const usual = Math.min(MAX_COIN, s.coin[side] + 2);
  const coin = Math.min(MAX_COIN, usual + incomeOf(s.board, side, groundOf(s)));
  const begun: GameState = {
    ...s,
    board,
    // Odin only shows you the other hand for as long as it's your turn.
    ...(s.gods && { gods: { ...s.gods, seen: { you: [], rival: [] } } }),
    coin: { ...s.coin, [side]: coin },
    events: coin > usual ? [...s.events, { type: "income", side, amount: coin - usual }] : s.events,
    hands: card ? { ...s.hands, [side]: [...s.hands[side], card] } : s.hands,
    decks: { ...s.decks, [side]: rest },
  };
  // The weather may have turned or a shield come down, which can leave someone on 0 without anyone lifting a finger.
  const field = [...board], events = [...begun.events], hands = { ...begun.hands };
  bury(field, events, hands, groundOf(s), begun.events.length);
  const ready = field.every((p, i) => p === board[i]) ? begun : { ...begun, board: field, events, hands, ...(begun.gods && { gods: mourn(begun.gods, events.slice(begun.events.length)) }) };
  return blows(ready).length || mends(ready).length || advance([...ready.board], side, groundOf(ready)).length ? { ...ready, skirmish: true } : ready;
}

/** Everyone who's about to strike because it's the start of their commander's turn, and who they'll hit. Nobody fights while bogged down. */
export function blows(s: GameState): { from: number; to: number; amount: number }[] {
  const side = turnOf(s), ground = groundOf(s);
  return s.board.flatMap((p, from) => {
    const duel = p?.side === side && !isBogged(s.board, p, from, ground) ? warrior(p.card).duel : undefined;
    if (!duel) return [];
    const foe = (o: Offset) => {
      const x = step(from, o, side, s.board);
      return x !== null && s.board[x] && s.board[x].side !== side ? x : null;
    };
    if (duel.diagonal) {
      const strength = strengthMap(s.board, ground);
      const [to] = DIAGONAL.map(foe).filter((x) => x !== null).sort((x, y) => strength[x]! - strength[y]!);
      return to === undefined ? [] : [{ from, to, amount: duel.amount }];
    }
    if (duel.all) return [foe([-1, 0]), foe([0, 1]), foe([1, 0])].flatMap((to) => (to === null ? [] : [{ from, to, amount: duel.amount }]));
    const ahead = Array.from({ length: duel.far ? rowsOf(s.board) - 1 : 1 }, (_, n) => step(from, [0, n + 1], side, s.board));
    const to = ahead.find((x) => x !== null && s.board[x] && s.board[x].side !== side);
    if (to !== undefined && to !== null) return [{ from, to, amount: duel.amount }];
    if (!duel.turns) return [];
    // Nobody to face, so they turn on whoever is weaker beside them. The left one breaks a tie.
    const strength = strengthMap(s.board, ground);
    const [beside] = BESIDE.map(foe).filter((x) => x !== null).sort((x, y) => strength[x]! - strength[y]!);
    return beside === undefined ? [] : [{ from, to: beside, amount: duel.amount }];
  });
}

/** Moves everyone who marches up a space, if there's room. Whoever is furthest forward goes first, to make way for the ones behind. */
function advance(board: Cell[], side: Side, ground: Ground): { from: number; to: number }[] {
  const cells = board.map((_, i) => i);
  return (side === "you" ? cells : cells.reverse()).flatMap((from) => {
    const p = board[from];
    if (p?.side !== side || onGround(p.card, ground).ability?.type !== "advance" || isBogged(board, p, from, ground)) return [];
    const to = step(from, [0, 1], side, board);
    if (to === null || board[to]) return [];
    board[to] = p;
    board[from] = null;
    return [{ from, to }];
  });
}

/** Everyone who's about to get strength back from a healer, and how much. */
function mends(s: GameState): { cell: number; amount: number }[] {
  const side = turnOf(s), ground = groundOf(s);
  const due = new Map<number, number>();
  s.board.forEach((p, i) => {
    const a = p?.side === side && !isBogged(s.board, p, i, ground) ? onGround(p.card, ground).ability : undefined;
    if (a?.type === "mend") for (const x of reachCells(p!.card, i, side, s.board)) if (s.board[x]?.side === side) due.set(x, (due.get(x) ?? 0) + a.amount);
  });
  return [...due].flatMap(([cell, most]) => {
    const p = s.board[cell]!, amount = Math.min(most, unhurt(p, ground) - p.strength);
    return amount > 0 ? [{ cell, amount }] : [];
  });
}

/** The start of a turn: healers heal, everyone who keeps attacking strikes at the same moment, then whoever is left marches. */
function skirmish({ skirmish: _, ...s }: GameState): GameState {
  const side = turnOf(s), ground = groundOf(s);
  const board = [...s.board], hands = { ...s.hands };
  const struck = blows(s), healed = mends(s);
  const events: GameState["events"] = [{ type: "skirmish", side, blows: struck.map(({ from, to }) => ({ from, to })), mended: healed.map((h) => h.cell) }];
  const hurt = (x: number, amount: number) => { board[x] = { ...board[x]!, strength: board[x]!.strength - amount }; };
  for (const { cell, amount } of healed) hurt(cell, -amount);
  for (const { from, to, amount } of struck) {
    const target = s.board[to]!;
    if (isProtected(s.board, to, ground)) {
      if (!events.some((e) => e.type === "held" && e.cell === to)) events.push({ type: "held", side: target.side, card: target.card, cell: to });
      continue;
    }
    hurt(to, amount);
    const a = onGround(target.card, ground).ability;
    if (a?.type === "riposte" && !isProtected(s.board, from, ground)) {
      hurt(from, a.amount);
      events.push({ type: "answered", from: to, to: from });
    }
  }
  bury(board, events, hands, ground);
  const since = events.length;
  const moves = advance(board, side, ground);
  events.push(...moves.map((m) => ({ type: "advanced" as const, side, ...m })));
  // Marching can take someone out of a friend's reach, or into a rival's.
  if (moves.length) bury(board, events, hands, ground, since);
  return { ...s, board, hands, events, ...(s.gods && { gods: mourn(s.gods, events) }) };
}

/** The same match once anything due at the start of the turn has happened. */
export const settled = (s: GameState): GameState => (s.skirmish ? plantFlags(s, skirmish(s)) : s);

/** Every few turns the gods make both sides an offer at the same moment, two gods each and none of them the same. */
function favour(s: GameState): GameState {
  if (!s.gods || isOver(s) || s.ply % (FAVOUR_TURNS * 2) !== 0) return s;
  let { rng } = s;
  let { deck } = s.gods;
  if (deck.length < 4) {
    const busy = [...deck, s.gods.held.you, s.gods.held.rival];
    let more: string[];
    [more, rng] = shuffle(GOD_IDS.filter((id) => !busy.includes(id)), rng);
    deck = [...deck, ...more];
  }
  const [a, b, c, d, ...rest] = deck;
  return { ...s, rng, gods: { ...s.gods, deck: rest, offers: { you: [a!, b!], rival: [c!, d!] } }, events: [...s.events, { type: "favour" }] };
}

/** Immortals close ranks once their commander has moved. */
function recover(board: Cell[], side: Side, ground: Ground): Cell[] {
  return board.map((p) => {
    if (p?.side !== side || onGround(p.card, ground).ability?.type !== "immortal") return p;
    return p.strength < unhurt(p, ground) ? { ...p, strength: unhurt(p, ground) } : p;
  });
}

function endTurn(before: GameState): GameState {
  const s = { ...before, board: recover(before.board, turnOf(before), groundOf(before)) };
  if (s.mode !== "weather") return startTurn(favour({ ...s, ply: s.ply + 1 }));
  const day = dayOf(s);
  const ply = s.ply + 1;
  if (ply % TURNS_PER_DAY !== 0) return startTurn({ ...s, ply });

  const horn: Horn = {
    day,
    held: roads(s.board, s.skies[day]!).map((x) => x.holder),
    worth: hornWorth(day),
  };
  const events: GameState["events"] = [...s.events, { type: "horn", horn }];
  const upcoming = s.skies[day + 1];
  if (upcoming && upcoming !== s.skies[day]) events.push({ type: "weather", weather: upcoming });
  return startTurn({ ...s, ply, horns: [...s.horns, horn], events });
}

/** How a battle starts when both armies are already decided, as they are in Conquest. */
export interface Muster {
  armies: Record<Side, readonly string[]>;
  /** One of yours who's sure to be in your opening hand. */
  first?: string;
  /** Warriors your rival already has standing on their own row. */
  posts?: readonly string[];
  /** Extra coin your rival starts with. */
  coin?: number;
  sky?: Weather;
}
/** Where they stand: the middle road for one, or either side of it for two. */
const POSTS = [[], [2], [1, 3]];

/** Each side leads with one hero, already in hand. Without a choice, the seed picks two different ones. */
export function newGame(seed: number, first: Side = "you", mode: Mode = "weather", chosen?: Record<Side, string>, patrons?: { you: string | null; rival: string }, muster?: Muster, rows = ROWS): GameState {
  let rng = seed | 0;
  let v: number;
  let mine: string[], theirs: string[];
  const ids = WARRIORS.filter((c) => !c.legendary).map((c) => c.id);
  [v, rng] = costlessNext(rng);
  [mine, rng] = shuffle(muster?.armies.you ?? ids, rng);
  [theirs, rng] = shuffle(muster?.armies.rival ?? ids, rng);
  let drawn: string[];
  [drawn, rng] = shuffle(HEROES, rng);
  const heroes = chosen ?? { you: drawn[0]!, rival: drawn[1]! };
  let gods: Pantheon | undefined;
  if (mode === "mythology") {
    let deck: string[];
    [deck, rng] = shuffle(GOD_IDS, rng);
    const spare = deck.find((id) => id !== patrons?.rival)!;
    const held = patrons ? { ...patrons, you: patrons.you === "random" ? spare : patrons.you } : { you: deck[0]!, rival: deck[1]! };
    const none = { you: [], rival: [] };
    gods = { held, offers: none, spent: none, seen: none, last: null, fallen: none, curses: [], leap: { you: false, rival: false }, deck: deck.filter((id) => id !== held.you && id !== held.rival) };
  }
  // Both commanders are always dealt something cheap enough for a first turn.
  const deal = (hero: string, cards: string[], sure?: string) => {
    const deck = sure ? [sure, ...cards.filter((id) => id !== sure)] : cards;
    const i = deck.findIndex((id) => warrior(id).cost === 1), slot = sure ? 1 : 0;
    if (i >= HAND - 1) [deck[slot], deck[i]] = [deck[i]!, deck[slot]!];
    return [hero, ...deck];
  };
  mine = deal(heroes.you, mine, muster?.first);
  theirs = deal(heroes.rival, theirs);
  // Going first is slightly harder in Weather, slightly easier in Normal, and even in Mythology,
  // so the commander at a disadvantage starts with an extra card, or an extra coin.
  // Everyone gets one more coin in Mythology, so that heroes are in reach from the first turn.
  const size = (side: Side) => HAND + (mode === "weather" && side === first ? 1 : 0);
  const startCoin = (side: Side) => 1 + (mode === "normal" && side !== first ? 1 : 0) + (mode === "mythology" ? 1 : 0) + (side === "rival" ? muster?.coin ?? 0 : 0);
  const board = new Array<Cell>(COLS * rows).fill(null);
  const posts = muster?.posts ?? [];
  posts.forEach((card, i) => { board[homeRow("rival", board) * COLS + POSTS[posts.length]![i]!] = { card, side: "rival", strength: onGround(card, muster?.sky ?? "fair").strength }; });
  return startTurn({
    mode, passes: 0, seed, rng, first, heroes, ply: 0, ...(gods && { gods }),
    board, ...(muster?.sky && { sky: muster.sky }),
    hands: { you: mine.slice(0, size("you")), rival: theirs.slice(0, size("rival")) },
    decks: { you: mine.slice(size("you")), rival: theirs.slice(size("rival")) },
    coin: { you: startCoin("you"), rival: startCoin("rival") },
    skies: [...WEATHER_TABLES[Math.floor(v * WEATHER_TABLES.length)]!],
    horns: [],
    events: [],
  });
}

/**
 * Everything a warrior's skill does when they arrive. Changes `board` and `events` as it goes, and keeps track of
 * both sides' cards and coin. A god can set a skill off again, so it isn't tied to playing a card.
 */
export function skills(s: GameState, side: Side, board: Cell[], events: GameState["events"], mine: { hand: string[]; deck: string[]; coin: number; forge: NonNullable<GameState["forge"]> }) {
  let { hand, deck, coin } = mine;
  const { forge } = mine;
  let theirHand = s.hands[other(side)];
  let theirs = s.coin[other(side)];
  let { skies, sky } = s;
  const ground = groundOf(s);

  /** True if the rival here can be attacked. Records it when someone protected shrugs one off. */
  const exposed = (x: number, moving = false): boolean => {
    const p = board[x]!;
    if (!isProtected(board, x, ground) && !(moving && isRooted(board, x))) return true;
    events.push({ type: "held", side: p.side, card: p.card, cell: x });
    return false;
  };
  /** Where the warrior doing all this is standing, for anyone who hits back. */
  let striker = -1;
  /** All the damage a warrior does on arrival goes through here. Returns how much was really done. */
  const damage = (x: number | null, amount: number, pierce = false): number => {
    const hit = x === null ? null : board[x];
    if (!hit || hit.side === side || (!pierce && !exposed(x!))) return 0;
    const before = [...board];
    board[x!] = { ...hit, strength: hit.strength - amount };
    const answer = onGround(hit.card, ground).ability;
    const me = board[striker];
    if (answer?.type === "riposte" && me && !isProtected(board, striker, ground)) {
      board[striker] = { ...me, strength: me.strength - answer.amount };
      events.push({ type: "answered", from: x!, to: striker });
    }
    // What was really taken is limited by the strength they were showing, counting any help from friends.
    return hit.strength >= amount ? amount : Math.min(amount, Math.max(0, hit.strength, strengthMap(before, ground)[x!]!));
  };

  /** Takes what coin there is from the other commander. */
  const seize = (amount: number) => {
    const taken = Math.min(theirs, amount);
    theirs -= taken;
    coin = Math.min(MAX_COIN, coin + taken);
    if (taken) events.push({ type: "stole", side, amount: taken });
  };

  /** Does whatever this warrior does on arrival, and says where they end up standing. */
  const arrive = (cell: number): number => {
    striker = cell;
    const { card } = board[cell]!;
    const a = onGround(card, ground).ability;
    const ahead = step(cell, [0, 1], side, board);
    const target = ahead === null ? null : board[ahead];
    const rivalAt = (offset: Offset): number | null => {
      const x = step(cell, offset, side, board);
      return x !== null && board[x] && board[x].side !== side ? x : null;
    };
    const stronger = (by: number): Placed => ({ ...board[cell]!, strength: board[cell]!.strength + by });

    const { jab } = warrior(card);
    for (const o of jab?.at ?? []) damage(step(cell, o, side, board), jab!.amount);

    switch (a?.type) {
      case "barrage":
        for (let n = 1; n < rowsOf(board); n++) damage(step(cell, [0, n], side, board), a.amount);
        break;
      case "ransom":
        if (target && target.side !== side && exposed(ahead!, true)) {
          theirHand = [...theirHand, target.card];
          board[ahead!] = null;
          seize(a.amount);
        }
        break;
      case "conquer": {
        const plunder = reachCells(card, cell, side, board).reduce((sum, x) => sum + damage(x, a.amount), 0);
        board[cell] = stronger(plunder);
        break;
      }
      case "march": {
        let at = cell;
        for (let to = ahead; to !== null && !board[to]; to = step(to, [0, 1], side, board)) at = to;
        if (at !== cell) {
          board[at] = board[cell]!;
          board[cell] = null;
          events.push({ type: "marched", side, from: cell, to: at });
        }
        striker = at;
        damage(step(at, [0, 1], side, board), a.amount);
        return at;
      }
      case "legion":
        for (const o of BESIDE) {
          const x = step(cell, o, side, board);
          if (x !== null && !board[x] && !isBarred(board, x, side)) board[x] = { card: a.card, side, strength: onGround(a.card, ground).strength };
        }
        break;
      case "charm":
        if (target && target.side !== side && strengthMap(board, ground)[ahead!]! <= a.limit && exposed(ahead!)) board[ahead!] = { ...target, side };
        break;
      case "challenge": {
        const strength = strengthMap(board, ground);
        const far = (x: number) => Math.abs(colOf(x) - colOf(cell)) * rowsOf(board) + Math.abs(rowOf(x) - rowOf(cell)); // nearest road breaks a tie
        const [best] = board.flatMap((p, x) => (p && p.side !== side ? [x] : [])).sort((x, y) => strength[y]! - strength[x]! || far(x) - far(y));
        if (best !== undefined) damage(best, a.amount);
        break;
      }
      case "snipe": case "drill": case "joust": {
        const gap = Array.from({ length: rowsOf(board) - 1 }, (_, n) => n).find((n) => rivalAt([0, n + 1]) !== null);
        if (gap === undefined) break;
        const extra = a.type === "drill" ? alliesAt(board, cell, side, BESIDE).length
          // Friends in the way don't slow a horse down, but only open ground speeds it up.
          : a.type === "joust" ? Array.from({ length: gap }, (_, n) => board[step(cell, [0, n + 1], side, board)!]).filter((p) => !p).length : 0;
        damage(rivalAt([0, gap + 1]), a.amount + extra);
        break;
      }
      case "swoop":
        damage(preyOf(board, cell, side, ground), a.amount);
        break;
      case "topple":
        damage(ahead, target && strengthMap(board, ground)[ahead!]! >= a.from ? a.big : a.amount);
        break;
      case "broadside":
        if (ahead !== null) for (let c = 0; c < COLS; c++) damage(rowOf(ahead) * COLS + c, a.amount);
        break;
      case "plunder": {
        // Nobody holds two of the same card, so he leaves anything you already have, and your own copy of what he takes never turns up.
        const loot = theirHand.filter((x) => !warrior(x).legendary && !hand.includes(x));
        const [pick] = costlessNext(s.rng ^ Math.imul(s.ply + 1, 0x9e3779b1));
        const taken = loot[Math.floor(pick * loot.length)];
        if (!taken) break;
        theirHand = theirHand.filter((_, i) => i !== theirHand.indexOf(taken));
        hand = [...hand, taken];
        deck = deck.filter((x) => x !== taken);
        events.push({ type: "plundered", side, card: taken });
        break;
      }
      case "prospect": {
        const theirsToo = claimedCells(board, other(side), s.flags);
        coin = Math.min(MAX_COIN, coin + reachCells(card, cell, side, board).filter((x) => !board[x] && theirsToo.has(x)).length);
        break;
      }
      case "sap":
        damage(ahead, a.amount, true);
        break;
      case "finish":
        damage(ahead, target && target.strength < unhurt(target, ground) ? a.hurt : a.amount);
        break;
      case "trample":
        for (const n of [1, 2]) damage(step(cell, [0, n], side, board), a.amount);
        break;
      case "heal":
        for (const { cell: x, ally } of alliesAt(board, cell, side, warrior(card).reach))
          board[x] = { ...ally, strength: Math.max(ally.strength, unhurt(ally, ground)) };
        break;
      case "forge":
        forge[side] = a.amount;
        break;
      case "smite":
        damage(ahead, a.amount);
        break;
      case "volley":
        for (const x of reachCells(card, cell, side, board)) damage(x, a.amount);
        break;
      case "longshot":
        damage(ahead, a.near);
        damage(step(cell, [0, 2], side, board), a.far);
        break;
      case "encircle": {
        const flanks = [rivalAt([-1, 1]), rivalAt([1, 1])].filter((x) => x !== null);
        for (const x of flanks) damage(x, flanks.length === 2 ? a.both : a.amount);
        break;
      }
      case "charge":
        if (ahead !== null && !target) board[cell] = stronger(a.amount);
        break;
      case "capture":
        board[cell] = stronger(damage(ahead, a.amount));
        break;
      case "honour":
        for (const x of reachCells(card, cell, side, board)) {
          const ally = board[x];
          if (ally?.side === side) board[x] = { ...ally, strength: ally.strength + a.amount, honoured: (ally.honoured ?? 0) + a.amount };
        }
        break;
      case "slay":
      case "rout":
        if (target && target.side !== side && (a.type === "slay" || strengthMap(board, ground)[ahead!]! <= a.amount) && exposed(ahead!)) {
          events.push({ type: "fell", side: target.side, card: target.card, cell: ahead!, routed: true });
          if (onGround(target.card, ground).ability?.type === "immortal") theirHand = [...theirHand, target.card];
          board[ahead!] = null;
        }
        break;
      case "spoils":
        coin = Math.min(MAX_COIN, coin + reachCells(card, cell, side, board).filter((x) => board[x]?.side === side).length);
        break;
      case "raid":
        seize(a.amount);
        break;
      case "push": {
        const behind = step(cell, [0, 2], side, board);
        if (!target || target.side === side || behind === null || board[behind]) break;
        // A blow that came first has already shown whether they can be hurt, and may have finished them off.
        if (jab && (isProtected(board, ahead!, ground) || isRooted(board, ahead!) || !strengthMap(board, ground)[ahead!])) break;
        if (exposed(ahead!, true)) {
          board[behind] = board[ahead!]!;
          board[ahead!] = null;
        }
        break;
      }
      case "draw":
        hand = [...hand, ...deck.slice(0, a.amount)];
        deck = deck.slice(a.amount);
        break;
      case "coin":
        coin = Math.min(MAX_COIN, coin + a.amount);
        break;
      case "turnWeather": {
        const w = dayOf(s) + 1;
        skies = skies.map((t, i) => (i === w ? (t === "dry" ? "rain" : "dry") : t));
        if (sky) sky = sky === "dry" ? "rain" : "dry";
        break;
      }
    }
    return cell;
  };
  return { arrive, after: () => ({ hand, deck, coin, theirHand, theirs, skies, sky }) };
}

/**
 * Who a surgeon gets to in time, and which surgeon. It only works on wounds, not on anyone being held back, and only
 * if they'd be able to stand afterwards. A surgeon who is going down too can't help. The strongest is treated first.
 */
function rescues(board: Cell[], lost: number[], ground: Ground): Map<number, number> {
  const saved = new Map<number, number>();
  const ready = board.flatMap((p, i) => (p && !p.treated && !lost.includes(i) && onGround(p.card, ground).ability?.type === "heal" ? [i] : []));
  if (!ready.length) return saved;
  for (const cell of [...lost].sort((a, b) => unhurt(board[b]!, ground) - unhurt(board[a]!, ground))) {
    const p = board[cell]!;
    if (p.strength > 0 || (onGround(p.card, ground).ability?.type === "undying" && !p.risen)) continue;
    const by = ready.find((i) => board[i]!.side === p.side && ![...saved.values()].includes(i) && reachCells(board[i]!.card, i, p.side, board).includes(cell));
    if (by === undefined) continue;
    const after = strengthReports(board.map((q, i) => (i === cell ? { ...p, strength: 1 } : q)), ground)[cell]!;
    if (after.bogged || after.strength > 0) saved.set(cell, by);
  }
  return saved;
}

/**
 * Anyone showing 0 leaves the field: defeated if damage did it, routed if they're only being held back. Being bogged
 * down in mud is the exception, because it passes. Losing one warrior can cost another their support, so it goes
 * round until everyone left is standing. `since` skips events that have already been dealt with.
 */
export function bury(board: Cell[], events: GameState["events"], hands: Record<Side, string[]>, ground: Ground, since = 0) {
  let seen = since;
  for (;;) {
    // Some don't go quietly.
    for (; seen < events.length; seen++) {
      const e = events[seen]!;
      const a = e.type === "fell" ? onGround(e.card, ground).ability : undefined;
      if (e.type !== "fell" || a?.type !== "lastStand") continue;
      const x = step(e.cell, [0, 1], e.side, board), foe = x === null ? null : board[x];
      if (!foe || foe.side === e.side || isProtected(board, x!, ground)) continue;
      board[x!] = { ...foe, strength: foe.strength - a.amount };
      events.push({ type: "answered", from: e.cell, to: x! });
    }
    const reports = strengthReports(board, ground);
    const lost = board.flatMap((p, cell) => (p && (reports[cell]!.bogged ? p.strength <= 0 : reports[cell]!.strength === 0) ? [cell] : []));
    if (!lost.length) break;
    const saved = rescues(board, lost, ground);
    for (const cell of lost) {
      const p = board[cell]!, by = saved.get(cell);
      if (by !== undefined) {
        board[cell] = { ...p, strength: 1 };
        board[by] = { ...board[by]!, treated: true };
        events.push({ type: "rose", side: p.side, card: p.card, cell, by });
        continue;
      }
      const own = onGround(p.card, ground).ability;
      if (own?.type === "undying" && !p.risen) {
        board[cell] = { ...p, strength: own.amount, risen: true };
        events.push({ type: "rose", side: p.side, card: p.card, cell });
        continue;
      }
      events.push({ type: "fell", side: p.side, card: p.card, cell, ...(p.strength > 0 && { routed: true }) });
      if (warrior(p.card).ability?.type === "immortal") hands[p.side] = [...hands[p.side], p.card];
      board[cell] = null;
    }
  }
  // Whoever is left to remember them grows stronger for it.
  board.forEach((p, i) => {
    const a = p && onGround(p.card, ground).ability;
    if (a?.type !== "spirits" && a?.type !== "trophies") return;
    const gained = a.amount * events.slice(since).filter((e) => e.type === "fell" && (e.side === p!.side) === (a.type === "spirits")).length;
    if (gained) board[i] = { ...p!, strength: p!.strength + gained, spirits: (p!.spirits ?? 0) + gained };
  });
}

/** Adds this turn's losses to the list Hades reads. Immortals are already back in hand, and followers aren't cards. */
export function mourn(gods: Pantheon, events: GameState["events"]): Pantheon {
  const lost = events.flatMap((e) => (e.type === "fell" && warrior(e.card).ability?.type !== "immortal" && !warrior(e.card).lookalike ? [e] : []));
  if (!lost.length) return gods;
  const add = (side: Side) => [...(gods.fallen?.[side] ?? []), ...lost.filter((e) => e.side === side).map((e) => e.card)];
  return { ...gods, fallen: { you: add("you"), rival: add("rival") } };
}

/** Whether a side has nowhere left to play and no god to call on, however much coin they save. */
const stuck = (s: GameState, side: Side) =>
  !s.gods?.held[side] && !s.gods?.offers[side].length && ![...claimedCells(s.board, side, s.flags)].some((x) => !s.board[x]);

/** Pure: same state and action in, same state out. Illegal actions change nothing. */
export function reduce(before: GameState, action: GameAction): GameState {
  const after = act(before, action);
  return after === before || !before.flags || action.type === "SKIRMISH" ? after : plantFlags(settled(before), after);
}

function act(before: GameState, action: GameAction): GameState {
  if (isOver(before)) return before;
  // Nothing else can happen in a turn until its skirmish has.
  const s = settled(before);
  if (action.type === "SKIRMISH") return s;
  const side = turnOf(s);

  // An offer from the gods has to be answered first. Keeping the god you already have counts as an answer.
  const offers = s.gods?.offers[side] ?? [];
  if (action.type === "CHOOSE_GOD") {
    if (!s.gods || !offers.length || (!offers.includes(action.god) && s.gods.held[side] !== action.god)) return before;
    return {
      ...s, events: [{ type: "chose", side, god: action.god }],
      gods: { ...s.gods, held: { ...s.gods.held, [side]: action.god }, offers: { ...s.gods.offers, [side]: [] } },
    };
  }
  if (offers.length) return before;
  if (action.type === "INVOKE") {
    const after = invoke(s, action.target);
    return after === s ? before : after;
  }

  if (action.type === "PASS") {
    const passed: GameState = { ...s, passes: passesAfter(s), events: [{ type: "passed", side }] };
    if (!mustersLeft(s)) return endTurn(passed);
    const [card, ...rest] = s.decks[side];
    return endTurn({
      ...passed, mustered: { ...s.mustered, [side]: (s.mustered?.[side] ?? 0) + 1 },
      hands: { ...s.hands, [side]: [...s.hands[side], card!] }, decks: { ...s.decks, [side]: rest },
      events: [{ type: "passed", side, drew: true }],
    });
  }

  const { card, cell } = action;
  const spec = s.hands[side].includes(card) ? onGround(card, groundOf(s)) : null;
  const price = costOf(s.board, side, card, s.gods?.leap[side]);
  if (!spec || price > s.coin[side] || !openCells(s.board, side, card, s.gods?.leap[side], s.flags).has(cell)) return before;

  const board = [...s.board];
  // Anything a smith left on the anvil goes to whoever is played next.
  const forged = s.forge?.[side] ?? 0;
  const fresh: Placed = { card, side, strength: spec.strength + forged, ...(forged && { forged }) };
  const forge = { ...s.forge, [side]: 0 };
  // The Morrigan's curse is waiting for anyone new.
  const marked = (s.gods?.curses ?? []).filter((c) => c.side === side && c.road === colOf(cell)).length;
  board[cell] = Array.from({ length: marked }).reduce<Placed>(cursed, fresh);
  // Just the one: someone who changed sides can come home as a second copy.
  const used = s.hands[side].indexOf(card);
  const events: GameState["events"] = [{ type: "played", side, card, cell }];
  const { arrive, after } = skills(s, side, board, events, { hand: s.hands[side].filter((_, i) => i !== used), deck: s.decks[side], coin: s.coin[side] - price, forge });
  const leaping = s.gods?.leap[side] ?? false;
  const landed = arrive(cell);
  if (leaping) arrive(landed);
  const { hand, deck, coin, theirHand, theirs, skies, sky } = after();
  const hands = side === "you" ? { you: hand, rival: theirHand } : { you: theirHand, rival: hand };
  bury(board, events, hands, groundOf(s));
  const gods = s.gods && { ...mourn(s.gods, events), leap: { ...s.gods.leap, [side]: false }, seen: { ...s.gods.seen, [side]: [] } };

  return endTurn({
    ...s, ...(gods && { gods }), ...(sky && { sky }), board, skies, forge, passes: 0,
    hands,
    decks: { ...s.decks, [side]: deck },
    coin: side === "you" ? { you: coin, rival: theirs } : { you: theirs, rival: coin },
    events,
  });
}
