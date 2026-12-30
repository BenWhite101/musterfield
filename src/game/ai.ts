import { DAYS, FAVOUR_TURNS, LAST_PASS, claimedCells, colOf, costOf, dayOf, groundOf, heldGround, hornWorth, incomeOf, isOver, legalMoves, other, points, reachCells, reduce, roads, settled, turnOf } from "./engine";
import { godTargets, powerOf } from "./powers";
import { warrior } from "./warriors";
import type { GameAction, GameState, GodTarget, Side } from "./types";

export type CommanderId = "tam" | "edda" | "osric";

export interface Commander {
  id: CommanderId;
  name: string;
  about: string;
  /** Random wobble added to each move's score. Higher means sloppier. */
  wobble: number;
  /** How far ahead they weigh later horns against the next one. */
  foresight: number;
  /** Whether they picture your best reply before choosing. */
  looksAhead: boolean;
  /** How many moves they spot each turn, picked at random, and how many targets for a god. Leave it out and they see them all. */
  notices?: number;
}

export const COMMANDERS: readonly Commander[] = [
  { id: "tam", name: "Tam", about: "A squire with a borrowed army. Keen, and easily distracted.", wobble: 2.8, foresight: 0.2, looksAhead: false, notices: 3 },
  { id: "edda", name: "Edda", about: "Thirty years in the field. Always checks the forecast.", wobble: 0.25, foresight: 0.6, looksAhead: false },
  { id: "osric", name: "Osric", about: "Works out your next move before making his.", wobble: 0, foresight: 0.6, looksAhead: true },
];

export const commander = (id: CommanderId) => COMMANDERS.find((k) => k.id === id)!;

/** Coin in hand, plus what earners should still make, less the same for the other commander. */
function coinLead(s: GameState, side: Side, turnsLeft: number): number {
  // Cheaper cards are as good as extra coin, as long as there are turns left to spend it.
  const saving = (who: Side) => 4 - costOf(s.board, who, "hannibal");
  const worth = (who: Side) => s.coin[who] + (incomeOf(s.board, who, groundOf(s)) + saving(who)) * Math.min(4, turnsLeft);
  return worth(side) - 0.5 * worth(other(side));
}

/** Strength a smith has waiting, which is worth less once there are few spaces left to use it. */
const forgeLead = (s: GameState, side: Side) => (s.forge?.[side] ?? 0) - (s.forge?.[other(side)] ?? 0);

/** What surgeons who can still save someone are worth: a share of the strongest warrior each is watching over. */
const careLead = (s: GameState, side: Side) => s.board.reduce((sum, p, i) => {
  if (!p || p.treated || warrior(p.card).ability?.type !== "heal") return sum;
  const best = Math.max(0, ...reachCells(p.card, i, p.side, s.board).map((x) => (s.board[x]?.side === p.side ? s.board[x].strength : 0)));
  return sum + (p.side === side ? 1 : -1) * Math.min(5, best);
}, 0);

/** What each empty space under a flag is worth outside Weather mode. With flags nobody else can use it, so it keeps its worth to the end. */
const GROUND = 2;

/** Normal mode: how the final score is likely to land, with a premium on actually winning. */
function evaluateNormal(s: GameState, side: Side): number {
  const foe = other(side);
  if (isOver(s)) {
    const p = points(s);
    return p[side] - p[foe] + 8 * Math.sign(p[side] - p[foe]);
  }
  const full = s.board.filter(Boolean).length / s.board.length;
  const spread = 3.5 - 2.5 * full; // leads get safer as the board fills
  let score = 0;
  for (const x of roads(s.board, groundOf(s))) {
    if (!x.you && !x.rival) continue;
    const chance = 1 / (1 + Math.exp(-(x[side] - x[foe]) / spread));
    score += chance * x[side] - (1 - chance) * x[foe];
  }
  const room = (who: Side) => s.flags ? heldGround(s, who) : [...claimedCells(s.board, who, s.flags)].filter((c) => !s.board[c]).length;
  return score + 8 * Math.tanh(score / 8) * full + (s.flags ? GROUND : (1 - full) * 0.4) * (room(side) - room(foe)) + (1 - full) * 0.4 * coinLead(s, side, 10 * (1 - full)) + Math.min(1, 2 * (1 - full)) * 0.7 * forgeLead(s, side) + (1 - full) * 0.3 * careLead(s, side);
}

/** What the gods have set in motion that the board doesn't show yet. */
function omens(s: GameState, side: Side): number {
  if (!s.gods || isOver(s)) return 0;
  const empty = s.board.filter((p) => !p).length;
  const turns = Math.min(5, empty / 3); // roughly how many each side has left
  const sign = (who: Side) => (who === side ? 1 : -1);
  let score = 0;
  for (const p of s.board) if (p?.rising) score += sign(p.side) * Math.min(p.rising, turns) * 0.8;
  for (const c of s.gods.curses) score -= sign(c.side) * 0.35 * s.board.filter((p, i) => !p && colOf(i) === c.road).length;
  for (const who of ["you", "rival"] as const) if (s.gods.leap[who]) score += sign(who) * Math.min(1, empty / 6) * 2.5;
  return score;
}

/** What a commander spots this turn. One who doesn't see everything often walks past the best of it. */
function spotted<T>(all: T[], k: Commander, random: () => number): T[] {
  if (k.notices === undefined || all.length <= k.notices) return all;
  return all.map((it) => ({ it, order: random() })).sort((a, b) => a.order - b.order).slice(0, k.notices).map((x) => x.it);
}

/** How much a commander would gain from calling on a god now, and the best way to do it. */
function bestCall(s: GameState, side: Side, god: string, k: Commander, random: () => number): { gain: number; target: GodTarget | null } {
  const ready: GameState = { ...s, gods: { ...s.gods!, held: { ...s.gods!.held, [side]: god }, offers: { ...s.gods!.offers, [side]: [] } } };
  const now = evaluate(ready, side, k.foresight);
  let best: { gain: number; target: GodTarget | null } = { gain: 0, target: null };
  for (const target of spotted(godTargets(ready, side, god), k, random)) {
    // Nobody knows where Susanoo's wind will blow, so picture it a few times over.
    const power = powerOf(s, god);
    const tries = power === "susanoo" ? [1, 2, 3, 4, 5].map((n) => ({ ...ready, rng: (s.rng ^ (n * 7919)) | 0 })) : [ready];
    let gain = tries.reduce((sum, g) => sum + evaluate(reduce(g, { type: "INVOKE", target }), side, k.foresight), 0) / tries.length - now;
    // Sun Wukong is only as good as the warrior he carries, so try them all.
    if (power === "sun-wukong") {
      const after = (g: GameState) => Math.max(...legalMoves(g).map((m) => evaluate(reduce(g, m), side, k.foresight)), -Infinity);
      gain = after(reduce(ready, { type: "INVOKE", target })) - after(ready) || 0;
    }
    // A warrior back in hand is worth having, as long as there's room left to play them.
    if (power === "hades") gain += 1.3 * (reduce(ready, { type: "INVOKE", target }).hands[side].length - s.hands[side].length) * Math.min(1, s.board.filter((p) => !p).length / 5);
    if (power === "odin") gain += 1.4 * Math.min(2, s.decks[side].length) * Math.min(1, s.board.filter((p) => !p).length / 8);
    if (gain > best.gain) best = { gain, target };
  }
  return best;
}

/** What a god is usually worth to hold on to, for choosing between favours before there's much to aim at. */
const PATIENCE = 2.6;

/** Answers an offer, or decides whether now is the moment to call on the god in hand. */
function godMove(s: GameState, side: Side, k: Commander, random: () => number): GameAction | null {
  if (!s.gods) return null;
  const held = s.gods.held[side];
  const offers = s.gods.offers[side];
  const wobble = () => (random() - 0.5) * k.wobble * 3;
  if (offers.length) {
    const [pick] = [...offers, ...(held ? [held] : [])].map((god) => ({ god, worth: Math.max(PATIENCE * 0.6, bestCall(s, side, god, k, random).gain) + wobble() })).sort((a, b) => b.worth - a.worth);
    return { type: "CHOOSE_GOD", god: pick!.god };
  }
  if (!held) return null;
  const { gain, target } = bestCall(s, side, held, k, random);
  if (!target) return null;
  // Waits for a good moment, but not past the next favour or the end of the match.
  const full = s.board.filter(Boolean).length / s.board.length;
  const next = FAVOUR_TURNS * 2 - (s.ply % (FAVOUR_TURNS * 2));
  const need = s.passes >= 2 || full > 0.8 ? 0.6 : next <= 2 ? PATIENCE * 0.45 : PATIENCE;
  return gain + wobble() >= need ? { type: "INVOKE", target } : null;
}

/** Expected points from here, seen from one side. Later horns count for less. */
export function evaluate(s: GameState, side: Side, foresight: number): number {
  if (s.mode !== "weather") return evaluateNormal(s, side) + omens(s, side);
  const p = points(s);
  let score = p[side] - p[other(side)];
  if (isOver(s)) return score * 1.5;
  const now = dayOf(s);
  for (let w = now; w < DAYS; w++) {
    const weight = hornWorth(w) * foresight ** (w - now);
    for (const road of roads(s.board, s.skies[w]!))
      score += weight * Math.tanh((road[side] - road[other(side)]) / 3);
  }
  const room = (who: Side) => s.flags ? heldGround(s, who) : [...claimedCells(s.board, who, s.flags)].filter((x) => !s.board[x]).length;
  const left = 1 - s.ply / 16;
  return score + left * (0.12 * (room(side) - room(other(side))) + 0.15 * coinLead(s, side, (16 - s.ply) / 2) + 0.2 * forgeLead(s, side) + 0.08 * careLead(s, side));
}

/** Cards the opponent could be holding. The AI never reads your actual hand. */
function couldHold(s: GameState, side: Side): string[] {
  return [...s.hands[side], ...s.decks[side]].sort();
}

export function chooseMove(s: GameState, k: Commander, random: () => number = Math.random): GameAction {
  if (s.skirmish) return { type: "SKIRMISH" };
  const side = turnOf(s);
  const call = godMove(s, side, k, random);
  if (call) return call;
  const options: GameAction[] = spotted([...legalMoves(s), { type: "PASS" }], k, random);
  const scored = options
    .map((action) => {
      // Whatever is about to happen at the start of their turn counts too.
      let after = settled(reduce(s, action));
      // Passing with one to go lets the other side end it, which they will if they're ahead.
      if (s.mode !== "weather" && after.passes === LAST_PASS - 1) {
        const p = points(after);
        if (p[side] < p[other(side)]) after = { ...after, passes: LAST_PASS };
      }
      return { action, after, score: evaluate(after, side, k.foresight) + (random() - 0.5) * 2 * k.wobble * (s.mode !== "weather" ? 5 : 1) };
    })
    .sort((a, b) => b.score - a.score);
  if (!k.looksAhead) return scored[0]!.action;

  let best = scored[0]!.action;
  let bestScore = -Infinity;
  for (const { action, after, score } of scored.slice(0, 8)) {
    let value = score;
    if (!isOver(after) && turnOf(after) !== side) {
      const foe = other(side);
      const pool = couldHold(after, foe).filter((c) => costOf(after.board, foe, c, after.gods?.leap[foe]) <= after.coin[foe]);
      const guess: GameState = {
        ...after, hands: { ...after.hands, [foe]: pool },
        ...(after.gods && { gods: { ...after.gods, offers: { you: [], rival: [] } } }),
      };
      const answers: GameAction[] = legalMoves(guess);
      if (after.passes === LAST_PASS - 1) answers.push({ type: "PASS" }); // they could end it here
      const replies = answers
        .map((m) => evaluate(settled(reduce(guess, m)), side, k.foresight))
        .sort((a, b) => a - b);
      // They won't always hold the perfect answer, so average a few good ones.
      const top = replies.slice(0, 6);
      if (top.length) value = 0.35 * score + 0.65 * (top.reduce((a, b) => a + b, 0) / top.length);
    }
    if (value > bestScore) [best, bestScore] = [action, value];
  }
  return best;
}
