import { look } from "@/components/bits";
import { eraOf } from "@/game/eras";
import { grouped, shuffled, shuffledAfter } from "@/components/order";
import { describe, expect, it } from "vitest";
import { chooseMove, commander } from "@/game/ai";
import { existsSync, readFileSync } from "node:fs";
import { PORTRAITS } from "@/components/portraits";
import { reachWords } from "@/components/bits";
import { changes } from "@/game/changes";
import { battle } from "@/game/battle";
import { cues } from "@/game/cues";
import { GODS } from "@/game/gods";
import { allows, lesson, LESSONS, type LessonId } from "@/game/lessons";
import { godTargets, isReady, pointAt } from "@/game/powers";
import { duelText, HEROES, onGround, roleOf, skillText, warrior, WARRIORS, weatherText } from "@/game/warriors";
import { initial, matchReducer, type MatchState } from "@/components/useMatch";
import { COLS, costOf, groundOf, isProtected, openCells, isOver, LAST_PLY, legalMoves, strengthMap, strengthReports, claimedCells, newGame, points, reduce, roads, settled, turnOf, incomeOf } from "@/game/engine";
import type { Cell, GameAction, GameState, GodTarget, Side } from "@/game/types";

const at = (row: number, col: number) => row * 5 + col;
const put = (...items: [number, string, Side, number][]) => {
  const board: Cell[] = new Array(20).fill(null);
  for (const [i, card, side, strength] of items) board[i] = { card, side, strength };
  return board;
};
/** A turn-one state with chosen cards, plenty of coin and a chosen board. */
const setup = (hand: string[], board = put(), extra: Partial<GameState> = {}): GameState => {
  const g = newGame(1, "you");
  return { ...g, board, hands: { ...g.hands, you: hand }, coin: { you: 6, rival: 6 }, skies: ["dry", "rain", "dry", "rain"], ...extra };
};

describe("warriors", () => {
  it("has 82, each with its own id and a reach", () => {
    expect(new Set(WARRIORS.map((c) => c.id)).size).toBe(82);
    expect(WARRIORS.every((c) => c.reach.length > 0)).toBe(true);
  });
});

describe("picking a hero", () => {
  const cards = (g: GameState, side: Side) => [...g.hands[side], ...g.decks[side]];
  it("puts each side's hero in their opening hand, and nobody else's in either deck", () => {
    for (let seed = 0; seed < 40; seed++) for (const mode of ["normal", "weather"] as const) {
      const g = newGame(seed, seed % 2 ? "you" : "rival", mode, { you: "oda", rival: "boudica" });
      expect([g.hands.you[0], g.hands.rival[0]]).toEqual(["oda", "boudica"]);
      expect(cards(g, "you").filter((id) => HEROES.includes(id))).toEqual(["oda"]);
      expect(cards(g, "rival").filter((id) => HEROES.includes(id))).toEqual(["boudica"]);
      expect(new Set(cards(g, "you")).size).toBe(61);
      for (const side of ["you", "rival"] as const) expect(g.hands[side].some((id) => WARRIORS.find((x) => x.id === id)!.cost === 1)).toBe(true);
    }
  });
  it("deals six cards each, plus the one drawn as a turn begins, and one more for going first in Weather", () => {
    const dealt = (mode: "normal" | "weather" | "mythology") => { const { you, rival } = newGame(3, "you", mode).hands; return [you.length, rival.length]; };
    expect([dealt("normal"), dealt("mythology"), dealt("weather")]).toEqual([[7, 6], [7, 6], [8, 6]]);
  });
  it("picks two different ones when nobody chooses", () => {
    for (let seed = 0; seed < 60; seed++) {
      const { you, rival } = newGame(seed).heroes!;
      expect(you).not.toBe(rival);
    }
  });
  it("opens over the setup screen, closes without starting, and leads the match once chosen", () => {
    const setupScreen: MatchState = { ...initial, screen: "setup", commander: "tam" };
    const open = matchReducer(setupScreen, { type: "MUSTER", commander: "osric" });
    expect([open.screen, open.picking]).toEqual(["setup", "osric"]);
    expect(matchReducer(open, { type: "STAND_DOWN" })).toEqual(setupScreen);
    const on = matchReducer(open, { type: "START", commander: "osric", seed: 4, first: "you", heroes: { you: "saladin", rival: "hannibal" } });
    expect([on.screen, on.picking, on.commander, on.history[0]!.heroes]).toEqual(["match", null, "osric", { you: "saladin", rival: "hannibal" }]);
  });
});

describe("the second muster", () => {
  const play = (card: string, board: Cell[], cell = at(3, 1), extra: Partial<GameState> = {}) => {
    const before = { ...setup([card], board, { mode: "normal", ...extra }) };
    return { before, after: reduce(before, { type: "PLAY_CARD", card, cell }) };
  };
  const left = (s: GameState, ...cells: number[]) => cells.map((i) => s.board[i]?.strength);
  it("Musketeer hits the first rival up the road, past his own side, and nobody behind them", () => {
    const { before, after } = play("musketeer", put([at(2, 1), "squire", "you", 2], [at(1, 1), "samurai", "rival", 4], [at(0, 1), "king", "rival", 2]));
    expect(left(after, at(2, 1), at(1, 1), at(0, 1))).toEqual([2, 1, 2]);
    expect(battle(before, after)).toContainEqual({ type: "shot", what: "ball", from: at(3, 1), to: at(1, 1), held: false });
  });
  it("Sapper gets through protection that stops everyone else", () => {
    const board = put([at(2, 1), "centurion", "rival", 5]);
    expect(left(play("sapper", board).after, at(2, 1))).toEqual([3]);
    expect(left(play("knight", board).after, at(2, 1))).toEqual([5]);
  });
  it("Agojie does more to someone already hurt", () => {
    expect(left(play("agojie", put([at(2, 1), "samurai", "rival", 4])).after, at(2, 1))).toEqual([2]);
    expect(left(play("agojie", put([at(2, 1), "war-elephant", "rival", 5])).after, at(2, 1))).toEqual([1]);
  });
  it("Winged Hussar damages rivals in both spaces ahead", () => {
    expect(left(play("winged-hussar", put([at(2, 1), "knight", "rival", 3], [at(1, 1), "samurai", "rival", 4], [at(0, 1), "samurai", "rival", 4])).after, at(2, 1), at(1, 1), at(0, 1))).toEqual([1, 2, 4]);
  });
  it("Man-at-Arms, Gladiator and Bannerman work from who is around them", () => {
    const facing = put([at(3, 0), "man-at-arms", "you", 2], [at(2, 0), "viking", "rival", 2], [at(3, 4), "man-at-arms", "rival", 2]);
    expect([at(3, 0), at(3, 4)].map((i) => strengthMap(facing, "fair")[i])).toEqual([4, 2]);
    const ring = put([at(2, 1), "gladiator", "you", 2], [at(1, 0), "viking", "rival", 2], [at(1, 1), "viking", "rival", 2], [at(3, 2), "viking", "rival", 2], [at(0, 1), "viking", "rival", 2], [at(2, 2), "squire", "you", 2]);
    expect(strengthMap(ring, "fair")[at(2, 1)]).toBe(5);
    const flag = put([at(3, 1), "bannerman", "you", 1], [at(1, 1), "viking", "you", 2], [at(3, 2), "viking", "you", 2], [at(0, 1), "viking", "rival", 2]);
    expect([at(3, 1), at(1, 1), at(3, 2), at(0, 1)].map((i) => strengthMap(flag, "fair")[i])).toEqual([1, 3, 2, 2]);
  });
  it("Field Surgeon heals either side back to full, no further", () => {
    const { before, after } = play("field-surgeon", put([at(3, 0), "samurai", "you", 1], [at(3, 2), "jaguar-warrior", "you", 4], [at(2, 1), "knight", "you", 1]));
    expect(left(after, at(3, 0), at(3, 2), at(2, 1))).toEqual([4, 4, 1]);
    expect(battle(before, after)).toContainEqual({ type: "cheer", cell: at(3, 0) });
  });
  it("War Elephant opens up the space ahead as well as either side", () => {
    const { after } = play("war-elephant", put(), at(3, 1));
    expect([at(2, 1), at(3, 0), at(3, 2)].map((x) => claimedCells(after.board, "you").has(x))).toEqual([true, true, true]);
  });
  it("Immortal starts on 3, or 2 in Weather", () => {
    expect([onGround("immortal", "fair").strength, onGround("immortal", "dry").strength, onGround("immortal", "rain").strength]).toEqual([3, 2, 2]);
    expect(weatherText(warrior("immortal"))).toContain("Starts on 2 strength.");
  });
  it("Field Surgeon tends whoever is behind him too", () => {
    const { after } = play("field-surgeon", put([at(3, 1), "samurai", "you", 1], [at(1, 1), "knight", "you", 1]), at(2, 1));
    expect(left(after, at(3, 1), at(1, 1))).toEqual([4, 1]);
  });
  describe("saving someone", () => {
    const care = (...rest: Parameters<typeof put>) => put([at(1, 2), "field-surgeon", "rival", 2], ...rest);
    it("leaves the first warrior in his reach who'd be defeated on 1, once", () => {
      const { before, after } = play("musketeer", care([at(1, 1), "knight", "rival", 2]));
      expect(after.board[at(1, 1)]).toMatchObject({ card: "knight", strength: 1 });
      expect(after.board[at(1, 2)]!.treated).toBe(true);
      const now = changes(before, after);
      expect([now.rose, now.routed]).toEqual([[{ side: "rival", card: "knight", cell: at(1, 1), by: at(1, 2) }], []]);
      expect(battle(before, after).filter((f) => f.type === "cheer").map((f) => f.type === "cheer" && f.cell)).toEqual([at(1, 2), at(1, 1)]);
      expect(cues(before, after).map((c) => c.cue)).toContain("sun");
      const spent = care([at(1, 1), "knight", "rival", 2]).map((p) => (p?.card === "field-surgeon" ? { ...p, treated: true } : p));
      expect(play("musketeer", spent).after.board[at(1, 1)]).toBeNull();
    });
    it("covers left, right and behind, but nobody ahead", () => {
      // The rival's home row is 0, so behind him is towards it.
      const hit = (surgeon: number) => play("musketeer", put([surgeon, "field-surgeon", "rival", 2], [at(1, 1), "knight", "rival", 2])).after.board[at(1, 1)]?.strength;
      expect([at(1, 0), at(1, 2), at(0, 1), at(0, 0)].map(hit)).toEqual([1, 1, undefined, undefined]);
      expect(play("longbowman", put([at(2, 1), "field-surgeon", "rival", 2], [at(1, 1), "knight", "rival", 2])).after.board[at(1, 1)]?.strength).toBe(1);
    });
    it("can't save himself, or anyone who falls at the same moment he does", () => {
      expect(play("musketeer", put([at(1, 1), "field-surgeon", "rival", 2], [at(1, 2), "knight", "rival", 3])).after.board[at(1, 1)]).toBeNull();
      const both = play("longbowman", put([at(2, 1), "field-surgeon", "rival", 1], [at(1, 1), "knight", "rival", 2])).after;
      expect([both.board[at(2, 1)], both.board[at(1, 1)]]).toEqual([null, null]);
    });
    it("only treats wounds, so anyone sent running or held down to 0 still goes", () => {
      expect(play("shinobi", put([at(2, 1), "squire", "rival", 2], [at(2, 2), "field-surgeon", "rival", 2])).after.board[at(2, 1)]).toBeNull();
      const held = play("pikeman", put([at(2, 1), "knight", "rival", 3], [at(2, 2), "field-surgeon", "rival", 2])).after;
      expect([held.board[at(2, 1)], held.board[at(2, 2)]!.treated]).toEqual([null, undefined]);
    });
    it("isn't wasted on someone who couldn't stand afterwards, or who can get up alone", () => {
      const pinned = play("musketeer", put([at(1, 1), "knight", "rival", 3], [at(1, 2), "field-surgeon", "rival", 2], [at(2, 1), "pikeman", "you", 1]));
      expect(pinned.after.board[at(1, 2)]!.treated).toBeUndefined();
      const cid = play("musketeer", care([at(1, 1), "el-cid", "rival", 2])).after;
      expect([cid.board[at(1, 1)]!.strength, cid.board[at(1, 2)]!.treated]).toEqual([3, undefined]);
    });
    it("goes to the strongest when two fall at once", () => {
      const { after } = play("cannoneer", put([at(2, 0), "squire", "rival", 1], [at(1, 1), "field-surgeon", "rival", 2], [at(2, 2), "viking", "rival", 1]), at(3, 1));
      expect(left(after, at(2, 0), at(2, 2))).toEqual([undefined, undefined]);
      const row = play("yi-sun-sin", put([at(2, 0), "squire", "rival", 1], [at(2, 1), "centurion", "rival", 5], [at(2, 2), "musketeer", "rival", 1], [at(2, 3), "field-surgeon", "rival", 3], [at(2, 4), "samurai", "rival", 1])).after;
      expect(left(row, at(2, 2), at(2, 4), at(2, 3))).toEqual([undefined, 1, 1]);
    });
  });
  it("Blacksmith strengthens the next warrior only, and it isn't mistaken for damage or loot", () => {
    const one = play("blacksmith", put()).after;
    expect(one.forge?.you).toBe(2);
    const two = reduce({ ...reduce(one, { type: "PASS" }), hands: { you: ["viking", "slinger"], rival: [] }, coin: { you: 6, rival: 6 } }, { type: "PLAY_CARD", card: "viking", cell: at(3, 2) });
    expect(two.board[at(3, 2)]).toEqual({ card: "viking", side: "you", strength: 4, forged: 2 });
    expect(strengthReports(two.board, "fair")[at(3, 2)]!.reasons).toEqual([{ from: "forged", amount: 2 }]);
    expect(two.forge?.you).toBe(0);
    const hurt = put(); hurt[at(3, 2)] = { card: "viking", side: "you", strength: 3, forged: 2 };
    expect(strengthReports(hurt, "fair")[at(3, 2)]!).toMatchObject({ strength: 3, reasons: [{ from: "forged", amount: 2 }, { from: "hurt", amount: -1 }] });
  });
  it("Immortal recovers after his own side's turn, and comes home if routed", () => {
    const board = put([at(3, 1), "immortal", "you", 1], [at(0, 1), "immortal", "rival", 1]);
    expect(left(reduce(setup([], board, { mode: "normal" }), { type: "PASS" }), at(3, 1), at(0, 1))).toEqual([3, 1]);
    const { before, after } = play("shinobi", put([at(2, 1), "immortal", "rival", 2]));
    expect(after.hands.rival).toContain("immortal");
    expect(changes(before, after).routed).toEqual([{ side: "rival", card: "immortal", cell: at(2, 1), home: true }]);
  });
});

describe("Mythology mode", () => {
  /** Your turn, with a god in hand. */
  const holding = (god: string, board: Cell[], extra: Partial<GameState> = {}): GameState => {
    const g = newGame(5, "you", "mythology", { you: "oda", rival: "boudica" }, { you: god, rival: "zeus" === god ? "ra" : "zeus" });
    return { ...g, board, ...extra };
  };
  const call = (god: string, board: Cell[], target: GodTarget = {}, extra: Partial<GameState> = {}) => {
    const before = holding(god, board, extra);
    const after = reduce(before, { type: "INVOKE", target });
    expect(after, `${god} did nothing`).not.toBe(before);
    expect(after.gods!.held.you).toBeNull();
    expect(after.gods!.spent.you).toEqual([god]);
    expect([after.ply, turnOf(after), after.coin.you >= before.coin.you]).toEqual([before.ply, "you", true]);
    return { before, after };
  };
  const left = (s: GameState, ...cells: number[]) => cells.map((i) => s.board[i]?.strength ?? null);

  it("starts each side with the god they chose, and offers both sides two new ones every four turns", () => {
    let g = newGame(3, "you", "mythology", { you: "oda", rival: "boudica" }, { you: "thor", rival: "mars" });
    expect(g.gods!.held).toEqual({ you: "thor", rival: "mars" });
    const pass = (s: GameState) => reduce({ ...s, passes: 0 }, { type: "PASS" });
    for (let i = 0; i < 7; i++) { g = pass(g); expect(g.gods!.offers.you).toEqual([]); }
    g = pass(g);
    const { you, rival } = g.gods!.offers;
    expect(new Set([...you, ...rival, "thor", "mars"]).size).toBe(6);
    expect(g.events.some((e) => e.type === "favour")).toBe(true);
    // It has to be answered before anything else, with one of the two or the god you already have.
    expect(pass(g).ply).toBe(g.ply);
    expect(reduce(g, { type: "CHOOSE_GOD", god: rival[0]! })).toBe(g);
    expect(reduce(g, { type: "CHOOSE_GOD", god: "thor" }).gods!.held.you).toBe("thor");
    const chose = reduce(g, { type: "CHOOSE_GOD", god: you[1]! });
    expect([chose.gods!.held.you, chose.gods!.offers.you.length, chose.gods!.offers.rival.length]).toEqual([you[1], 0, 2]);
  });
  it("can be used once, for free, and gives the other side a chance to answer", () => {
    const { after } = call("brigid", put([at(3, 0), "samurai", "you", 1]), {}, { passes: 1 });
    expect(after.passes).toBe(0);
    expect(reduce(after, { type: "INVOKE", target: {} })).toBe(after);
    expect(isOver(reduce(after, { type: "PASS" }))).toBe(false);
  });
  it("Zeus hits a crowded road harder, but not past protection", () => {
    expect(left(call("zeus", put([at(0, 1), "samurai", "rival", 4], [at(1, 1), "knight", "rival", 3], [at(2, 1), "viking", "you", 2]), { road: 1 }).after, at(0, 1), at(1, 1), at(2, 1))).toEqual([2, 1, 2]);
    expect(left(call("zeus", put([at(0, 1), "samurai", "rival", 4], [at(1, 1), "centurion", "rival", 5], [at(2, 1), "war-elephant", "rival", 7]), { road: 1 }).after, at(0, 1), at(1, 1), at(2, 1))).toEqual([1, 5, 4]);
  });
  it("Odin draws two and shows the other hand until your turn is over", () => {
    const { before, after } = call("odin", put());
    expect(after.hands.you.length).toBe(before.hands.you.length + 2);
    expect(after.gods!.seen.you).toEqual(before.hands.rival);
    expect(reduce(after, { type: "PASS" }).gods!.seen.you).toEqual([]);
  });
  it("Ra burns through protection and heals your own", () => {
    expect(left(call("ra", put([at(0, 2), "centurion", "rival", 5], [at(3, 2), "samurai", "you", 1]), { road: 2 }).after, at(0, 2), at(3, 2))).toEqual([4, 4]);
  });
  it("Athena strengthens and shields three until your next turn", () => {
    const { after } = call("athena", put([at(3, 1), "viking", "you", 2], [at(3, 2), "viking", "you", 2], [at(3, 4), "viking", "you", 2]), { cell: at(3, 1) });
    expect([at(3, 1), at(3, 2), at(3, 4)].map((i) => [strengthMap(after.board, "fair")[i], isProtected(after.board, i, "fair")])).toEqual([[4, true], [3, true], [2, false]]);
    const theirs = reduce(after, { type: "PASS" });
    expect(isProtected(theirs.board, at(3, 1), "fair")).toBe(true);
    const back = reduce(theirs, { type: "PASS" });
    const mine = isOver(back) ? reduce({ ...theirs, passes: 0 }, { type: "PASS" }) : back;
    expect([strengthMap(mine.board, "fair")[at(3, 1)], isProtected(mine.board, at(3, 1), "fair")]).toEqual([4, false]);
  });
  it("Thor knocks them back, or hits harder if there's no room", () => {
    const { before, after } = call("thor", put([at(1, 1), "samurai", "rival", 4]), { cell: at(1, 1) });
    expect(left(after, at(1, 1), at(0, 1))).toEqual([null, 1]);
    expect(changes(before, after).effects).toEqual([{ side: "rival", card: "samurai", cell: at(0, 1), from: 4, to: 1, pushed: true }]);
    expect(left(call("thor", put([at(0, 1), "samurai", "rival", 4]), { cell: at(0, 1) }).after, at(0, 1))).toEqual([null]);
  });
  it("never offers a target that can't be hurt, except to gods who can get past it", () => {
    const board = put([at(0, 2), "centurion", "rival", 5]);
    for (const [god, n] of [["zeus", 0], ["thor", 0], ["susanoo", 0], ["quetzalcoatl", 0], ["perun", 1], ["ra", 1]] as const)
      expect([god, godTargets(holding(god, board)).length]).toEqual([god, n]);
  });
  it("aims by pointing at the field", () => {
    const targets = (god: string, board: Cell[]) => godTargets(holding(god, board));
    const board = put([at(0, 1), "samurai", "rival", 4], [at(3, 0), "viking", "you", 2]);
    expect(pointAt(targets("zeus", board), null, at(2, 1))).toEqual({ road: 1 });
    expect(pointAt(targets("zeus", board), null, at(2, 3))).toBeNull();
    const row = targets("quetzalcoatl", board);
    expect(pointAt(row, null, at(0, 4))).toEqual({ row: 0, dir: 1 });
    expect(pointAt(row, { row: 0, dir: 1 }, at(0, 4))).toEqual({ row: 0, dir: -1 });
    const swap = targets("veles", board), half = pointAt(swap, null, at(3, 0));
    expect([isReady(swap, half), isReady(swap, pointAt(swap, half, at(0, 1))), pointAt(swap, half, at(3, 0)), pointAt(swap, half, at(2, 2))]).toEqual([false, true, null, null]);
  });
  it("Anubis takes the two weakest rivals on 2 or less, and can't be called on for nobody", () => {
    const { before, after } = call("anubis", put([at(0, 1), "samurai", "rival", 1], [at(1, 3), "knight", "rival", 0], [at(0, 4), "knight", "rival", 3], [at(3, 0), "peasant", "you", 1]));
    expect(left(after, at(0, 1), at(1, 3), at(0, 4), at(3, 0))).toEqual([null, null, 3, 1]);
    expect(changes(before, after).routed).toHaveLength(2);
    // Never more than two, however many are weak. Between equals, he takes whoever has come furthest.
    const crowd = call("anubis", put([at(0, 0), "viking", "rival", 2], [at(0, 1), "samurai", "rival", 1], [at(0, 2), "slinger", "rival", 2], [at(1, 3), "herald", "rival", 2])).after;
    expect(left(crowd, at(0, 0), at(0, 1), at(0, 2), at(1, 3))).toEqual([2, null, 2, null]);
    const none = holding("anubis", put([at(0, 4), "knight", "rival", 3]));
    expect(reduce(none, { type: "INVOKE", target: {} })).toBe(none);
  });
  it("Morrigan's curse catches whoever is there and whoever comes later", () => {
    const { after } = call("morrigan", put([at(0, 1), "samurai", "rival", 4]), { road: 1 });
    expect(left(after, at(0, 1))).toEqual([3]);
    expect(strengthReports(after.board, "fair")[at(0, 1)]!.reasons).toEqual([{ from: "cursed", amount: -1 }]);
    const theirs = { ...reduce(after, { type: "PASS" }), hands: { you: [], rival: ["knight"] }, coin: { you: 6, rival: 6 } };
    const later = reduce(theirs, { type: "PLAY_CARD", card: "knight", cell: [...openCells(theirs.board, "rival", "knight")].find((x) => x % COLS === 1)! });
    expect(later.board.find((p) => p?.card === "knight")).toMatchObject({ strength: 4, cursed: 1 });
  });
  it("Brigid heals everyone and strengthens your next warrior", () => {
    const { after } = call("brigid", put([at(3, 0), "samurai", "you", 1], [at(2, 4), "knight", "you", 1]));
    expect([...left(after, at(3, 0), at(2, 4)), after.forge?.you]).toEqual([4, 5, 2]);
  });
  it("Perun splits armour", () => {
    expect(left(call("perun", put([at(0, 1), "centurion", "rival", 5]), { cell: at(0, 1) }).after, at(0, 1))).toEqual([null]);
    expect(left(call("perun", put([at(0, 1), "samurai", "rival", 4]), { cell: at(0, 1) }).after, at(0, 1))).toEqual([1]);
  });
  it("Veles swaps any two and takes a coin, but can't touch the protected", () => {
    const board = put([at(3, 0), "viking", "you", 2], [at(0, 4), "samurai", "rival", 4], [at(0, 2), "centurion", "rival", 5]);
    const { after } = call("veles", board, { cell: at(0, 4), swap: at(3, 0) }, { coin: { you: 1, rival: 3 } });
    expect([after.board[at(0, 4)]?.card, after.board[at(3, 0)]?.card, after.coin]).toEqual(["viking", "samurai", { you: 2, rival: 2 }]);
    expect(godTargets(holding("veles", board)).some((t) => t.cell === at(0, 2) || t.swap === at(0, 2))).toBe(false);
  });
  it("Mars moves a whole road up, front first", () => {
    const { after } = call("mars", put([at(3, 1), "viking", "you", 2], [at(2, 1), "squire", "you", 2], [at(0, 1), "king", "rival", 2]), { road: 1 });
    expect([after.board[at(1, 1)]?.card, after.board[at(2, 1)]?.card, after.board[at(3, 1)]]).toEqual(["squire", "viking", null]);
    expect(left(after, at(1, 1), at(2, 1))).toEqual([3, 3]);
  });
  it("Amaterasu heals a road, then strengthens it for good", () => {
    expect(left(call("amaterasu", put([at(3, 1), "samurai", "you", 1], [at(2, 1), "viking", "you", 2], [at(3, 2), "viking", "you", 2]), { road: 1 }).after, at(3, 1), at(2, 1), at(3, 2)).slice(0, 3)).toEqual([4 + 1, 2 + 1, 2]);
  });
  it("Susanoo scatters a road's rivals without losing or stacking anyone", () => {
    const { before, after } = call("susanoo", put([at(0, 1), "samurai", "rival", 4], [at(1, 1), "knight", "rival", 3], [at(2, 1), "centurion", "rival", 5]), { road: 1 });
    expect(after.board.filter(Boolean)).toHaveLength(3);
    expect([after.board[at(0, 1)], after.board[at(1, 1)], after.board[at(2, 1)]?.card]).toEqual([null, null, "centurion"]);
    expect(changes(before, after).routed).toEqual([]);
  });
  it("Sun Wukong carries your next warrior anywhere but their back row, and their skill happens twice", () => {
    const { after } = call("sun-wukong", put([at(1, 1), "samurai", "rival", 4], [at(0, 3), "king", "rival", 2]), {}, { hands: { you: ["knight", "slinger"], rival: [] }, coin: { you: 6, rival: 0 } });
    const spots = legalMoves(after).filter((m) => m.card === "knight").map((m) => m.cell);
    expect(spots).toContain(at(2, 1));
    expect(spots.some((x) => x < COLS)).toBe(false);
    const played = reduce(after, { type: "PLAY_CARD", card: "knight", cell: at(2, 1) });
    expect(left(played, at(1, 1))).toEqual([null]);
    expect(played.gods!.leap.you).toBe(false);
    expect(played.coin.you).toBe(3); // 4 coin, less 1
  });
  it("skills that build on themselves work twice", () => {
    const twice = (card: string, board: Cell[], cell: number) => reduce(call("sun-wukong", board, {}, { hands: { you: [card], rival: [] }, coin: { you: 6, rival: 0 } }).after, { type: "PLAY_CARD", card, cell });
    expect(left(twice("jaguar-warrior", put([at(2, 1), "war-elephant", "rival", 7]), at(3, 1)), at(3, 1), at(2, 1))).toEqual([6, 3]);
    expect(left(twice("cavalier", put(), at(3, 1)), at(3, 1))).toEqual([6]);
    const march = twice("alexander", put([at(0, 1), "war-elephant", "rival", 7]), at(3, 1));
    expect([march.board[at(1, 1)]?.card, march.board[at(0, 1)]?.strength, march.board.filter(Boolean).length]).toEqual(["alexander", 3, 2]);
  });
  it("Quetzalcoatl sweeps a row sideways, all together", () => {
    const { after } = call("quetzalcoatl", put([at(1, 1), "samurai", "rival", 4], [at(1, 2), "knight", "rival", 3], [at(1, 4), "viking", "rival", 2]), { row: 1, dir: 1 });
    expect(after.board.slice(5, 10).map((p) => p?.card ?? null)).toEqual([null, null, "samurai", "knight", "viking"]);
    expect(left(after, at(1, 2), at(1, 3), at(1, 4))).toEqual([3, 2, 1]);
  });
  it("Hades sends back the last warrior you lost, with coin for the journey", () => {
    const g = holding("hades", put([at(3, 0), "viking", "you", 2], [at(3, 1), "samurai", "you", 1]));
    expect(godTargets(g)).toEqual([]); // nobody lost yet
    // Your rival's Zeus takes the Viking, then the Samurai falls too.
    const hit = (s: GameState, road: number) => reduce({ ...s, ply: 1, gods: { ...s.gods!, held: { you: "hades", rival: "zeus" } } }, { type: "INVOKE", target: { road } });
    const lost = { ...hit(hit(g, 0), 1), ply: 2, coin: { you: 1, rival: 1 } };
    expect(lost.gods!.fallen.you).toEqual(["viking", "samurai"]);
    const after = reduce(lost, { type: "INVOKE", target: {} });
    expect(after.hands.you.at(-1)).toBe("samurai");
    expect([after.coin.you, after.gods!.fallen.you]).toEqual([3, ["viking"]]);
  });
  it("Loki does whatever the last god did, and nothing until there's been one", () => {
    const board = put([at(0, 1), "samurai", "rival", 4], [at(1, 1), "knight", "rival", 3]);
    const none = holding("loki", board);
    expect([godTargets(none), reduce(none, { type: "INVOKE", target: { road: 1 } })]).toEqual([[], none]);
    // Your rival calls on Zeus, and Loki was watching.
    const theirs = { ...none, ply: 1, gods: { ...none.gods!, held: { you: "loki", rival: "ra" } }, board: put([at(3, 1), "samurai", "you", 4], [at(0, 1), "samurai", "rival", 4]) };
    const seen = reduce(theirs, { type: "INVOKE", target: { road: 1 } });
    expect(seen.gods!.last).toBe("ra");
    const mine = { ...seen, ply: 2 };
    const after = reduce(mine, { type: "INVOKE", target: { road: 1 } });
    expect(after.events[0]).toMatchObject({ god: "loki", as: "ra" });
    expect(left(after, at(0, 1))).toEqual([3]);
    expect([after.gods!.spent.you, after.gods!.last, after.gods!.held.you]).toEqual([["loki"], "ra", null]);
  });
  it("Set turns a rival on the friends beside, ahead and behind them, but not the protected", () => {
    const board = put([at(1, 1), "samurai", "rival", 4], [at(0, 1), "knight", "rival", 3], [at(1, 2), "viking", "rival", 2], [at(1, 0), "centurion", "rival", 5], [at(2, 1), "squire", "you", 2], [at(0, 4), "herald", "rival", 2]);
    const { after } = call("set", board, { cell: at(1, 1) });
    expect(left(after, at(1, 1), at(0, 1), at(1, 2), at(1, 0), at(2, 1), at(0, 4))).toEqual([4, 1, null, 5, 2, 2]);
    expect(godTargets(holding("set", board)).some((t) => t.cell === at(0, 4))).toBe(false); // nobody beside him
  });
  it("Shennong heals someone and sets their skill off again", () => {
    const board = put([at(2, 1), "knight", "you", 1], [at(1, 1), "samurai", "rival", 4], [at(3, 4), "war-elephant", "you", 7], [at(3, 0), "camp-cook", "you", 1]);
    expect(left(call("shennong", board, { cell: at(2, 1) }).after, at(2, 1), at(1, 1))).toEqual([5, 2]);
    const cook = call("shennong", board, { cell: at(3, 0) }, { coin: { you: 1, rival: 1 } });
    expect(cook.after.coin.you).toBe(2);
    const targets = godTargets(holding("shennong", board)).map((t) => t.cell);
    expect(targets).not.toContain(at(3, 4)); // unhurt, with no skill to repeat
    const flag = call("shennong", put([at(3, 2), "herald", "you", 2]), { cell: at(3, 2) });
    expect(flag.after.hands.you.length).toBe(flag.before.hands.you.length + 1);
  });
  it("Huitzilopochtli's chosen grows now and on your next three turns", () => {
    const { after } = call("huitzilopochtli", put([at(3, 1), "viking", "you", 2]), { cell: at(3, 1) });
    expect(left(after, at(3, 1))).toEqual([3]);
    const theirs = reduce(after, { type: "PASS" });
    expect(left(theirs, at(3, 1))).toEqual([3]);
    let g = theirs;
    const seen: (number | null)[] = [];
    for (let i = 0; i < 9; i++) { g = reduce({ ...g, passes: 0, gods: { ...g.gods!, offers: { you: [], rival: [] } } }, { type: "PASS" }); if (turnOf(g) === "you") seen.push(left(g, at(3, 1))[0]!); }
    expect(seen).toEqual([4, 5, 6, 6, 6]);
  });
  it("plays whole matches without a stuck turn or a lost card", () => {
    for (let seed = 0; seed < 12; seed++) {
      let g = newGame(seed, seed % 2 ? "you" : "rival", "mythology");
      const total = (s: GameState) => s.board.filter((p) => p && p.card !== "legionary").length;
      let steps = 0;
      while (!isOver(g)) {
        const next = reduce(g, chooseMove(g, commander(seed % 3 ? "edda" : "tam")));
        expect(next).not.toBe(g);
        expect(Math.min(next.coin.you, next.coin.rival)).toBeGreaterThanOrEqual(0);
        expect(total(next)).toBeLessThanOrEqual(20);
        changes(g, next); battle(g, next); cues(g, next);
        g = next;
        expect(++steps).toBeLessThan(200);
      }
    }
  });
});

it("has a picture and a full description of every god, and never deals one", () => {
  expect(new Set(GODS.map((g) => g.id)).size).toBe(20);
  for (const g of GODS) {
    expect(existsSync(`public/gods/${g.id}.webp`), g.name).toBe(true);
    expect([g.power, g.text, g.lore].every(Boolean), g.name).toBe(true);
    expect(WARRIORS.some((w) => w.id === g.id)).toBe(false);
  }
});

it("gives every hero a homeland with a scene, and nobody else one", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  for (const c of WARRIORS) {
    expect(Boolean(c.home), c.name).toBe(Boolean(c.legendary));
    if (c.home) expect(existsSync(`public/scenes/${c.home}.webp`) && css.includes(`.home-${c.home} `), c.name).toBe(true);
  }
});

it("can describe every warrior in full, and has a picture of each", () => {
  for (const c of [...WARRIORS, warrior("legionary")]) {
    const words = [reachWords(c.reach), weatherText(c), skillText(c) ?? "", c.lore].join(" ");
    expect(words, c.name).not.toMatch(/undefined|NaN|\[object/);
    expect(PORTRAITS, c.name).toContain(c.lookalike ?? c.id);
  }
});

describe("the Queen and three more heroes", () => {
  const play = (card: string, board: Cell[], cell = at(3, 1), extra: Partial<GameState> = {}) => {
    const before = setup([card], board, { mode: "normal", ...extra });
    return { before, after: reduce(before, { type: "PLAY_CARD", card, cell }) };
  };
  it("Queen knights everyone around her for good, even once she's gone", () => {
    const { before, after } = play("queen", put([at(3, 0), "viking", "you", 2], [at(2, 2), "samurai", "you", 1], [at(3, 4), "viking", "you", 2], [at(2, 1), "viking", "rival", 2]));
    expect([at(3, 0), at(2, 2), at(3, 4), at(2, 1)].map((i) => after.board[i]?.strength)).toEqual([3, 2, 2, 2]);
    const without = after.board.map((p) => (p?.card === "queen" ? null : p));
    expect(strengthReports(without, "fair")[at(3, 0)]).toMatchObject({ strength: 3, reasons: [{ from: "honoured", amount: 1 }] });
    expect(battle(before, after).filter((f) => f.type === "cheer")).toHaveLength(2);
  });
  it("Guan Yu routs anyone ahead, unless they're protected", () => {
    const { before, after } = play("guan-yu", put([at(2, 1), "war-elephant", "rival", 7]));
    expect(after.board[at(2, 1)]).toBeNull();
    expect(battle(before, after).map((f) => f.type)).toEqual(expect.arrayContaining(["lunge", "blow", "tumble"]));
    expect(play("guan-yu", put([at(2, 1), "centurion", "rival", 1])).after.board[at(2, 1)]?.card).toBe("centurion");
  });
  it("Sun Tzu makes his own side's cards cheaper, never below 1, and it's what you really pay", () => {
    const board = put([at(3, 0), "sun-tzu", "you", 3]);
    expect([costOf(board, "you", "samurai"), costOf(board, "you", "slinger"), costOf(board, "rival", "samurai")]).toEqual([3, 1, 4]);
    const { before, after } = play("samurai", board, at(3, 1), { coin: { you: 3, rival: 0 } });
    expect(legalMoves(before).length).toBeGreaterThan(0);
    expect([after.board[at(3, 1)]?.card, after.coin.you]).toEqual(["samurai", 0]);
  });
  it("Spartacus lifts his side's 1 coin warriors, Legionaries included", () => {
    const board = put([at(3, 0), "spartacus", "you", 3], [at(3, 4), "slinger", "you", 2], [at(2, 4), "legionary", "you", 1], [at(3, 2), "viking", "you", 2], [at(0, 0), "slinger", "rival", 2]);
    expect([at(3, 0), at(3, 4), at(2, 4), at(3, 2), at(0, 0)].map((i) => strengthMap(board, "fair")[i])).toEqual([3, 4, 3, 2, 2]);
  });
});

const pairOf = (m: { before: GameState; after: GameState }) => [m.before, m.after] as const;

describe("legendary warriors", () => {
  const play = (card: string, board: Cell[], cell = at(2, 1), extra: Partial<GameState> = {}) => {
    const before = setup([card], board, { mode: "normal", ...extra });
    return { before, after: reduce(before, { type: "PLAY_CARD", card, cell }) };
  };
  it("Boudica gains 1 for each other road you're on, and no more for two on the same road", () => {
    const board = put([at(3, 1), "squire", "you", 2], [at(3, 0), "viking", "you", 2], [at(3, 3), "peasant", "you", 1], [at(2, 3), "herald", "you", 2], [at(0, 4), "king", "rival", 2], [at(2, 1), "boudica", "you", 3]);
    expect(strengthMap(board, "fair")[at(2, 1)]).toBe(5);
    expect(strengthReports(board, "fair")[at(2, 1)]!.reasons).toEqual([{ from: "uprising", amount: 2 }]);
  });
  it("Hannibal can go on any empty space but the other side's back row, unless it's in reach", () => {
    const board = put([at(1, 2), "king", "rival", 2]);
    const rows = (side: Side, b = board) => new Set([...openCells(b, side, "hannibal")].map((x) => Math.floor(x / COLS)));
    expect([...rows("you")].sort()).toEqual([1, 2, 3]);
    expect([...rows("rival")].sort()).toEqual([0, 1, 2]);
    expect(openCells(board, "you", "hannibal").size).toBe(14);
    expect(play("hannibal", board, at(1, 4)).after.board[at(1, 4)]?.card).toBe("hannibal");
    for (const cell of [at(0, 4), at(1, 2)]) {
      const { before, after } = play("hannibal", board, cell);
      expect(after).toBe(before);
    }
    const reached = put([at(1, 4), "viking", "you", 2]);
    expect(openCells(reached, "you", "hannibal").has(at(0, 4))).toBe(true);
    expect(openCells(reached, "you", "hannibal").has(at(0, 3))).toBe(false);
  });
  it("Saladin sends the rival home to their hand and takes a coin", () => {
    const { before, after } = play("saladin", put([at(3, 1), "squire", "you", 2], [at(1, 1), "war-elephant", "rival", 1]), at(2, 1), { coin: { you: 6, rival: 1 } });
    // Column 1, row 2 needs claiming first, which the squire does.
    expect(after.board[at(1, 1)]).toBeNull();
    expect(after.hands.rival).toContain("war-elephant");
    expect(after.coin).toEqual({ you: 3, rival: 2 }); // rival drops to 0, then earns 2 for their turn
    expect(changes(before, after).routed).toEqual([{ side: "rival", card: "war-elephant", cell: at(1, 1), home: true }]);
    expect(battle(before, after).map((f) => f.type)).toEqual(expect.arrayContaining(["lunge", "tumble", "coins", "legend"]));
  });
  it("Saladin can't move anyone who is protected, and earns no ransom", () => {
    const { after } = play("saladin", put([at(3, 1), "squire", "you", 2], [at(1, 1), "centurion", "rival", 5]), at(2, 1), { coin: { you: 6, rival: 1 } });
    expect(after.board[at(1, 1)]?.card).toBe("centurion");
    expect(after.coin.you).toBe(2);
  });
  it("Joan lifts everyone else on her side, wherever they are", () => {
    const board = put([at(2, 1), "joan-of-arc", "you", 2], [at(3, 4), "squire", "you", 2], [at(3, 0), "samurai", "you", 4], [at(0, 0), "samurai", "rival", 4]);
    const s = strengthMap(board, "fair");
    expect([at(2, 1), at(3, 4), at(3, 0), at(0, 0)].map((i) => s[i])).toEqual([2, 3, 5, 4]);
    const { before, after } = play("joan-of-arc", put([at(3, 1), "squire", "you", 2], [at(3, 4), "viking", "you", 2]));
    expect(battle(before, after).filter((f) => f.type === "cheer")).toHaveLength(2);
  });
  it("Lionheart gains 2 for each rival on his own road", () => {
    const board = put([at(3, 1), "lionheart", "you", 3], [at(0, 1), "samurai", "rival", 4], [at(1, 1), "viking", "rival", 2], [at(1, 2), "viking", "rival", 2], [at(2, 1), "squire", "you", 2]);
    expect(strengthMap(board, "fair")[at(3, 1)]).toBe(7);
  });
  it("Ælfred protects himself and his side of the road, and nobody else", () => {
    const board = put([at(3, 1), "aelfred", "you", 4], [at(1, 1), "squire", "you", 2], [at(3, 2), "squire", "you", 2], [at(0, 1), "viking", "rival", 2]);
    expect([at(3, 1), at(1, 1), at(3, 2), at(0, 1)].map((i) => isProtected(board, i, "fair"))).toEqual([true, true, false, false]);
  });
  it("Genghis takes 1 from everyone in his reach and keeps it", () => {
    const { before, after } = play("genghis", put([at(3, 1), "squire", "you", 2], [at(1, 0), "viking", "rival", 2], [at(0, 2), "king", "rival", 2], [at(1, 2), "centurion", "rival", 5], [at(0, 4), "slinger", "rival", 2]));
    expect([at(2, 1), at(1, 0), at(0, 2), at(1, 2), at(0, 4)].map((i) => after.board[i]?.strength)).toEqual([4, 1, 1, 5, 2]);
    expect(battle(before, after).filter((f) => f.type === "drain")).toHaveLength(2);
  });
  it("Alexander marches until he meets someone, and only damages a rival", () => {
    const foe = play("alexander", put([at(0, 1), "knight", "rival", 3]), at(3, 1));
    expect([foe.after.board[at(3, 1)], foe.after.board[at(1, 1)]?.card, foe.after.board[at(0, 1)]?.strength]).toEqual([null, "alexander", 1]);
    expect(changes(foe.before, foe.after)).toMatchObject({ played: { card: "alexander", cell: at(1, 1) }, marched: 2, routed: [], joined: [] });
    expect(battle(foe.before, foe.after)).toContainEqual({ type: "march", cell: at(1, 1), side: "you", rows: 2 });
    const friend = play("alexander", put([at(1, 1), "squire", "you", 2]), at(3, 1)).after;
    expect([friend.board[at(2, 1)]?.card, friend.board[at(1, 1)]?.strength]).toEqual(["alexander", 2]);
    expect(play("alexander", put(), at(3, 1)).after.board[at(0, 1)]?.card).toBe("alexander");
  });
  it("Caesar brings a Legionary to each side that has room", () => {
    const { before, after } = play("caesar", put([at(3, 2), "viking", "you", 2]), at(3, 1));
    expect([at(3, 0), at(3, 1), at(3, 2)].map((i) => after.board[i]?.card)).toEqual(["legionary", "caesar", "viking"]);
    expect(changes(before, after)).toMatchObject({ joined: [at(3, 0)], turned: [], routed: [] });
    expect(changes(...pairOf(play("caesar", put(), at(3, 1)))).joined).toEqual([at(3, 0), at(3, 2)]);
    expect(WARRIORS.some((x) => x.id === "legionary")).toBe(false);
  });
  it("Cleopatra wins over anyone on 3 or less, even someone you already have", () => {
    const board = put([at(3, 1), "squire", "you", 2], [at(1, 1), "viking", "rival", 2], [at(3, 4), "viking", "you", 2]);
    const { before, after } = play("cleopatra", board);
    expect(after.board[at(1, 1)]).toEqual({ card: "viking", side: "you", strength: 2 });
    expect(changes(before, after)).toMatchObject({ turned: [{ side: "you", card: "viking", cell: at(1, 1) }], routed: [], joined: [], effects: [] });
    const strong = play("cleopatra", put([at(3, 1), "squire", "you", 2], [at(1, 1), "samurai", "rival", 4])).after;
    expect(strong.board[at(1, 1)]?.side).toBe("rival");
    const safe = play("cleopatra", put([at(3, 1), "squire", "you", 2], [at(1, 1), "centurion", "rival", 1])).after;
    expect(safe.board[at(1, 1)]?.side).toBe("rival");
  });
  it("only plays one copy of a warrior you hold twice", () => {
    const g = { ...setup(["viking"], put(), { mode: "normal" }) };
    const two = { ...g, hands: { ...g.hands, you: ["viking", "viking"] } };
    expect(reduce(two, { type: "PLAY_CARD", card: "viking", cell: at(3, 1) }).hands.you).toEqual(["viking"]);
  });
  it("Marshal finds the strongest rival wherever they are, counting what boosts them", () => {
    const { before, after } = play("marshal", put([at(0, 4), "samurai", "rival", 4], [at(0, 0), "lionheart", "rival", 3], [at(3, 0), "viking", "you", 2], [at(2, 0), "squire", "you", 2]), at(3, 2));
    expect([after.board[at(0, 4)]?.strength, strengthMap(after.board, "fair")[at(0, 0)]]).toEqual([4, 4]);
    expect(battle(before, after)).toContainEqual({ type: "blow", to: at(0, 0), held: false });
  });
  it("Wallace keeps new rivals off his road, Hannibal and the legion included, but not your own side", () => {
    const board = put([at(1, 1), "wallace", "rival", 3], [at(3, 0), "viking", "you", 2]);
    expect(claimedCells(board, "you").has(at(3, 1))).toBe(false);
    expect([...openCells(board, "you", "hannibal")].some((x) => x % COLS === 1)).toBe(false);
    expect(claimedCells(board, "rival").has(at(0, 1))).toBe(true);
    const { after } = play("caesar", board, at(3, 2));
    expect([after.board[at(3, 1)], after.board[at(3, 3)]?.card]).toEqual([null, "legionary"]);
  });
  it("Oda hits every rival up his road, not his own side or other roads", () => {
    const { before, after } = play("oda", put([at(2, 1), "squire", "you", 2], [at(1, 1), "knight", "rival", 3], [at(0, 1), "samurai", "rival", 4], [at(1, 2), "viking", "rival", 2]), at(3, 1));
    expect([at(2, 1), at(1, 1), at(0, 1), at(1, 2)].map((i) => after.board[i]?.strength)).toEqual([2, 1, 2, 2]);
    expect(battle(before, after).filter((f) => f.type === "shot")).toHaveLength(2);
    expect(cues(before, after).map((c) => c.cue)).toContain("cannon");
  });
});

describe("weather", () => {
  const board = put([at(2, 0), "cavalier", "you", 3], [at(2, 1), "longbowman", "you", 2], [at(2, 2), "herald", "you", 2], [at(2, 3), "centurion", "you", 4], [at(3, 4), "cavalier", "you", 3]);
  it("leaves everyone alone when low", () => {
    const l = strengthMap(board, "dry");
    expect([l[10], l[11], l[12], l[13], l[19]]).toEqual([3, 2, 2, 4, 3]);
  });
  it("bogs down road, lifts deep, ignores sky and anchored, and spares the home row", () => {
    const l = strengthMap(board, "rain");
    expect([l[10], l[11], l[12], l[13], l[19]]).toEqual([0, 4, 2, 4, 3]);
  });
});

describe("reaches", () => {
  it("starts with only the home row lit", () => {
    expect([...claimedCells(put(), "you")].sort((a, b) => a - b)).toEqual([15, 16, 17, 18, 19]);
    expect([...claimedCells(put(), "rival")]).toEqual([0, 1, 2, 3, 4]);
  });
  it("points up the board for you and down it for the rival", () => {
    expect(claimedCells(put([at(3, 2), "longbowman", "you", 2]), "you").has(at(1, 2))).toBe(true);
    expect(claimedCells(put([at(0, 2), "longbowman", "rival", 2]), "rival").has(at(2, 2))).toBe(true);
  });
  it("does not wrap round the edges", () => {
    expect(claimedCells(put([at(2, 0), "shieldmaiden", "you", 2]), "you").has(at(1, 4))).toBe(false);
  });
  it("boosts allies and dims rivals, never below zero", () => {
    const board = put([at(3, 1), "drummer", "you", 1], [at(3, 2), "squire", "you", 2], [at(1, 4), "slinger", "rival", 1], [at(2, 4), "pikeman", "you", 1]);
    const l = strengthMap(board, "dry");
    expect(l[at(3, 2)]).toBe(3);
    expect(l[at(1, 4)]).toBe(0);
  });
});

describe("strength reports", () => {
  // The final board from a real match at high weather, which looked wrong but wasn't.
  const board = put(
    [at(0, 0), "pikeman", "rival", 1], [at(0, 1), "longbowman", "rival", 2], [at(0, 2), "zulu-warrior", "rival", 3], [at(0, 3), "herald", "rival", 2], [at(0, 4), "steppe-archer", "rival", 2],
    [at(1, 0), "herald", "you", 2], [at(1, 1), "drummer", "you", 1], [at(1, 2), "shieldmaiden", "you", 2], [at(1, 3), "king", "you", 2], [at(1, 4), "slinger", "rival", 1],
    [at(2, 1), "net-fighter", "rival", 2], [at(2, 2), "longbowman", "you", 2],
    [at(3, 0), "squire", "rival", 2], [at(3, 1), "pikeman", "you", 1], [at(3, 2), "net-fighter", "you", 2], [at(3, 3), "cavalier", "you", 3],
  );
  it("matches the roads shown on screen", () => {
    expect(roads(board, "rain").map((s) => [s.rival, s.you])).toEqual([[3, 0], [2, 3], [3, 5], [2, 5], [5, 0]]);
  });
  it("tells bogged apart from hindered, and names the cause", () => {
    const r = strengthReports(board, "rain");
    expect(r[at(1, 2)]).toMatchObject({ strength: 0, bogged: true });
    expect(r[at(1, 0)]).toMatchObject({ strength: 0, bogged: false });
    expect(r[at(1, 0)]!.reasons.map((x) => [typeof x.from === "string" ? x.from : x.from.card, x.amount])).toEqual([["pikeman", -3], ["drummer", 1]]);
  });
});

describe("abilities", () => {
  const play = (s: GameState, card: string, cell: number) => reduce(s, { type: "PLAY_CARD", card, cell });
  it("snuff lowers the rival ahead for good", () => {
    const s = play(setup(["berserker"], put([at(2, 0), "war-elephant", "rival", 7])), "berserker", at(3, 0));
    expect(s.board[at(2, 0)]?.strength).toBe(4);
  });
  it("shove pushes back a space, but only if it is free", () => {
    const free = play(setup(["samurai"], put([at(2, 0), "slinger", "rival", 1])), "samurai", at(3, 0));
    expect(free.board[at(1, 0)]?.card).toBe("slinger");
    expect(free.board[at(2, 0)]).toBeNull();
    const stuck = play(setup(["samurai"], put([at(2, 0), "slinger", "rival", 1], [at(1, 0), "war-elephant", "rival", 7])), "samurai", at(3, 0));
    expect(stuck.board[at(2, 0)]?.card).toBe("slinger");
  });
  it("turnWeather flips the next day and nothing else", () => {
    expect(play(setup(["druid"]), "druid", at(3, 0)).skies).toEqual(["dry", "dry", "dry", "rain"]);
  });
  it("draw and coin pay out", () => {
    const s = setup(["herald", "landsknecht"]);
    expect(play(s, "herald", at(3, 0)).hands.you).toHaveLength(2);
    expect(play(s, "landsknecht", at(3, 0)).coin.you).toBe(4);
  });
});

describe("reducer", () => {
  it("ignores illegal moves by returning the same state", () => {
    const s = setup(["squire"], put([at(3, 0), "slinger", "you", 1]));
    expect(reduce(s, { type: "PLAY_CARD", card: "squire", cell: at(3, 0) })).toBe(s); // taken
    expect(reduce(s, { type: "PLAY_CARD", card: "squire", cell: at(1, 0) })).toBe(s); // unclaimed
    expect(reduce(s, { type: "PLAY_CARD", card: "war-elephant", cell: at(3, 1) })).toBe(s); // not in hand
    const broke = { ...s, coin: { you: 0, rival: 0 } };
    expect(reduce(broke, { type: "PLAY_CARD", card: "squire", cell: at(3, 1) })).toBe(broke);
  });
  it("never changes the state it is given", () => {
    const s = newGame(7);
    const before = JSON.stringify(s);
    reduce(s, legalMoves(s)[0]!);
    expect(JSON.stringify(s)).toBe(before);
  });
  it("replays exactly from a seed and a list of moves", () => {
    const run = () => {
      let s = newGame(99);
      while (!isOver(s)) s = reduce(s, legalMoves(s)[s.ply % 3] ?? { type: "PASS" });
      return s;
    };
    expect(run()).toEqual(run());
  });
});

describe("whole matches", { timeout: 90_000 }, () => {
  it("finish after 16 turns with four horns and scores that add up", () => {
    for (let seed = 0; seed < 40; seed++) {
      let s = newGame(seed, seed % 2 ? "you" : "rival");
      const turns = { you: 0, rival: 0 };
      while (!isOver(s)) {
        s = settled(s);
        turns[turnOf(s)]++;
        const after = reduce(s, chooseMove(s, commander(seed % 2 ? "edda" : "osric")));
        expect(after.ply).toBe(s.ply + 1); // the AI only ever picks legal moves
        s = after;
      }
      expect(s.ply).toBe(LAST_PLY);
      expect(turns).toEqual({ you: 8, rival: 8 });
      expect(s.horns).toHaveLength(4);
      const p = points(s);
      expect(p.you + p.rival).toBeLessThanOrEqual(25);
      expect(roads(s.board, s.skies[3]!).map((x) => x.holder)).toEqual(s.horns[3]!.held);
    }
  });
});

describe("Normal mode", () => {
  const board = put(
    [at(3, 0), "viking", "you", 2], [at(0, 0), "slinger", "rival", 2], // tie
    [at(3, 1), "cavalier", "you", 3], [at(0, 1), "cavalier", "rival", 3], // tie
    [at(0, 2), "war-elephant", "rival", 7],
  );
  it("scores total strength on roads you hold, and nothing for ties", () => {
    const g: GameState = { ...newGame(1, "you", "normal"), board };
    expect(points(g)).toEqual({ you: 0, rival: 7 });
    expect(points({ ...g, board: board.map((p, i) => (i === at(0, 0) ? null : p)) })).toEqual({ you: 2, rival: 7 });
  });
  it("never turns to mud or bogs anyone down", () => {
    expect(strengthReports(put([at(2, 0), "cavalier", "you", 3]), "fair")[at(2, 0)]).toMatchObject({ strength: 3, bogged: false });
  });
  const passing = (g: GameState, times: number) => Array.from({ length: times }).reduce<GameState>((x) => reduce(x, { type: "PASS" }), g);
  it("ends when both sides have passed twice in a row, and a card in between starts the count again", () => {
    const g = newGame(3, "you", "normal");
    expect([1, 2, 3, 4].map((n) => isOver(passing(g, n)))).toEqual([false, false, false, true]);
    const played = passing(g, 3);
    expect(isOver(passing(reduce(played, legalMoves(played)[0]!), 3))).toBe(false);
  });
  it("always gives you another turn after saving, whoever is ahead and whoever passed first", () => {
    for (const before of [0, 1]) {
      const mine = { ...newGame(3, before ? "rival" : "you", "normal"), board: put([at(0, 0), "samurai", "rival", 9]) };
      const saved = passing(mine, before + 1); // you've just saved
      const back = passing(saved, 1); // and the rival passes, hoping to end it
      expect([isOver(back), turnOf(back)]).toEqual([false, "you"]);
      expect(back.coin.you).toBeGreaterThanOrEqual(4); // enough for anything
    }
  });
  it("doesn't drag it out when nobody has anywhere left to play", () => {
    const full = Array.from({ length: 20 }, (_, i): Cell => ({ card: "viking", side: i < 10 ? "rival" : "you", strength: 2 }));
    expect(isOver(passing({ ...newGame(3, "you", "normal"), board: full }, 2))).toBe(true);
  });
  it("rivals don't pass a match away while they're losing", () => {
    for (const k of ["edda", "osric"] as const) for (let seed = 0; seed < 25; seed++) {
      const g = { ...newGame(seed, "rival", "normal"), passes: 2, board: put([at(3, 0), "samurai", "you", 3]) };
      expect(chooseMove(g, commander(k)).type, `${k} ${seed}`).toBe("PLAY_CARD");
    }
  });
  it("Tam only spots a few moves a turn, so the best one often gets away", () => {
    const steady = { ...commander("tam"), wobble: 0 };
    const missed = (notices?: number) => {
      let n = 0;
      for (let seed = 0; seed < 40; seed++) {
        const g = newGame(seed, "rival", "normal");
        const best = JSON.stringify(chooseMove(g, { ...steady, notices: undefined }));
        const move = chooseMove(g, { ...steady, notices });
        if (move.type === "PLAY_CARD") expect(legalMoves(g)).toContainEqual(move);
        if (JSON.stringify(move) !== best) n++;
      }
      return n;
    };
    expect(commander("tam").notices).toBe(3);
    expect(missed()).toBe(0);
    expect(missed(3)).toBeGreaterThan(20);
    for (const k of ["edda", "osric"] as const) expect(commander(k).notices).toBeUndefined();
  });
  it("always finishes, for every commander", { timeout: 30_000 }, () => {
    for (let seed = 0; seed < 45; seed++) {
      let g = newGame(seed, seed % 2 ? "you" : "rival", "normal");
      while (!isOver(g)) {
        g = settled(g);
        const after = reduce(g, chooseMove(g, commander((["tam", "edda", "osric"] as const)[seed % 3]!)));
        expect(after.ply).toBe(g.ply + 1);
        g = after;
        expect(g.ply).toBeLessThan(100);
      }
    }
  });
});

describe("changes", () => {
  const play = (s: GameState, card: string, cell: number) => changes(s, reduce(s, { type: "PLAY_CARD", card, cell }));
  it("reports the card, its reach, who it hindered and which road turned", () => {
    const c = play(setup(["pikeman"], put([at(2, 0), "squire", "rival", 2])), "pikeman", at(3, 0));
    expect(c.played).toEqual({ side: "you", card: "pikeman", cell: at(3, 0) });
    expect(c.reach).toEqual([at(2, 0)]);
    expect(c.routed).toEqual([{ side: "rival", card: "squire", cell: at(2, 0), home: false }]);
    expect(c.flips).toEqual([{ road: 0, to: "you" }]);
  });
  it("follows a warrior that gets pushed", () => {
    const c = play(setup(["samurai"], put([at(2, 0), "slinger", "rival", 1])), "samurai", at(3, 0));
    expect(c.effects).toEqual([{ side: "rival", card: "slinger", cell: at(1, 0), from: 1, to: 1, pushed: true }]);
  });
  it("keeps the weather's changes apart from the move's", () => {
    // The last turn before a horn, with the weather about to come in.
    const s = { ...setup(["squire"], put([at(2, 4), "longbowman", "you", 2])), ply: 3, first: "rival" as const };
    const c = play(s, "squire", at(3, 0));
    expect(c.effects).toEqual([]);
    expect(c.shown).toMatchObject([{ card: "longbowman", from: 2, to: 4 }]);
  });
  it("is empty after a pass", () => {
    const s = setup([]);
    expect(changes(s, reduce(s, { type: "PASS" }))).toEqual({ invoked: null, moved: [], played: null, marched: 0, turned: [], joined: [], reach: [], effects: [], shown: [], routed: [], held: [], rose: [], plundered: null, stolen: 0, flips: [], ground: { you: 0, rival: 0 } });
  });
});

describe("attack abilities", () => {
  const play = (s: GameState, card: string, cell: number) => reduce(s, { type: "PLAY_CARD", card, cell });
  it("strike hits every rival in reach and spares your own", () => {
    const s = play(setup(["crossbowman"], put([at(2, 0), "war-elephant", "rival", 7], [at(1, 0), "cavalier", "you", 3])), "crossbowman", at(3, 0));
    expect(s.board[at(2, 0)]?.strength).toBe(5);
    expect(s.board[at(1, 0)]?.strength).toBe(3);
  });
  it("drain keeps only what it actually takes", () => {
    const s = play(setup(["jaguar-warrior"], put([at(2, 0), "slinger", "rival", 1])), "jaguar-warrior", at(3, 0));
    expect(s.board[at(2, 0)]).toBeNull();
    expect(s.board[at(3, 0)]?.strength).toBe(2);
    expect(strengthReports(s.board, "dry")[at(3, 0)]).toMatchObject({ strength: 2, reasons: [{ from: "captured", amount: 1 }] });
  });
  it("rout clears a dim rival, reports it, and leaves a bright one alone", () => {
    const start = setup(["shinobi"], put([at(2, 0), "cavalier", "rival", 3]));
    const before = { ...start, hands: { ...start.hands, rival: ["slinger"] } }; // each deck has one of everyone
    const after = play(before, "shinobi", at(3, 0));
    expect(after.board[at(2, 0)]).toBeNull();
    expect(changes(before, after).routed).toEqual([{ side: "rival", card: "cavalier", cell: at(2, 0), home: false }]);
    expect(play(setup(["shinobi"], put([at(2, 0), "war-elephant", "rival", 7])), "shinobi", at(3, 0)).board[at(2, 0)]).not.toBeNull();
  });
});

describe("coin abilities", () => {
  const play = (s: GameState, card: string, cell: number) => reduce(s, { type: "PLAY_CARD", card, cell });
  it("salvage pays for each ally in reach", () => {
    const board = put([at(3, 0), "squire", "you", 2], [at(3, 2), "squire", "you", 2], [at(2, 1), "slinger", "rival", 1]);
    expect(play(setup(["privateer"], board), "privateer", at(3, 1)).coin.you).toBe(6 - 3 + 2);
  });
  it("siphon moves coin, and can't take what isn't there", () => {
    // The rival's turn starts straight after, adding their usual 2.
    const s = setup(["viking"], put(), { coin: { you: 3, rival: 2 } });
    expect(play(s, "viking", at(3, 0)).coin).toEqual({ you: 2, rival: 3 });
    expect(play({ ...s, coin: { you: 3, rival: 0 } }, "viking", at(3, 0)).coin).toEqual({ you: 1, rival: 2 });
  });
  it("earners pay out each turn, but not while bogged", () => {
    const board = put([at(2, 0), "quartermaster", "you", 1]);
    expect(incomeOf(board, "you", "dry")).toBe(1);
    expect(incomeOf(board, "you", "rain")).toBe(0);
    expect(incomeOf(board, "rival", "dry")).toBe(0);
    const s = { ...setup([], board, { coin: { you: 0, rival: 0 } }), ply: 1 }; // rival passes, then it's your turn
    expect(reduce(s, { type: "PASS" }).coin.you).toBe(3);
  });
});

describe("portraits", () => {
  it("all belong to a real warrior and have a file", () => {
    for (const id of PORTRAITS) {
      expect(WARRIORS.some((w) => w.id === id), id).toBe(true);
      expect(existsSync(`public/warriors/${id}.webp`), id).toBe(true);
    }
  });
});

describe("warrior skills", () => {
  const play = (s: GameState, card: string, cell: number) => reduce(s, { type: "PLAY_CARD", card, cell });
  const normal = (hand: string[], board: Cell[]) => setup(hand, board, { mode: "normal" });
  const strengthAt = (board: Cell[], cell: number) => strengthReports(board, "fair")[cell]!.strength;

  it("Longbowman does 1 damage ahead and 2 beyond, and spares allies", () => {
    const s = play(normal(["longbowman"], put([at(2, 0), "knight", "rival", 3], [at(1, 0), "samurai", "rival", 4])), "longbowman", at(3, 0));
    expect([s.board[at(2, 0)]?.strength, s.board[at(1, 0)]?.strength]).toEqual([2, 2]);
    const own = play(normal(["longbowman"], put([at(2, 0), "knight", "you", 3])), "longbowman", at(3, 0));
    expect(own.board[at(2, 0)]?.strength).toBe(3);
  });
  it("Zulu Warrior does 1 to a lone diagonal rival, 2 each to a pair", () => {
    const one = play(normal(["zulu-warrior"], put([at(2, 0), "samurai", "rival", 4])), "zulu-warrior", at(3, 1));
    expect(one.board[at(2, 0)]?.strength).toBe(3);
    const two = play(normal(["zulu-warrior"], put([at(2, 0), "samurai", "rival", 4], [at(2, 2), "king", "rival", 2])), "zulu-warrior", at(3, 1));
    expect([two.board[at(2, 0)]?.strength, two.board[at(2, 2)]]).toEqual([2, null]);
  });
  it("Knight does 2 damage straight ahead", () => {
    expect(play(normal(["knight"], put([at(2, 0), "samurai", "rival", 4])), "knight", at(3, 0)).board[at(2, 0)]?.strength).toBe(2);
  });
  it("Centurion shrugs off damage, pushes and routs, but can still be hindered", () => {
    const board = put([at(2, 0), "centurion", "rival", 5]);
    for (const card of ["knight", "crossbowman", "jaguar-warrior", "samurai"]) {
      const before = normal([card], board);
      const after = play(before, card, at(3, 0));
      expect(after.board[at(2, 0)], card).toEqual({ card: "centurion", side: "rival", strength: 5 });
      expect(changes(before, after).held, card).toEqual([{ side: "rival", card: "centurion", cell: at(2, 0) }]);
    }
    expect(play(normal(["shinobi"], put([at(2, 0), "centurion", "rival", 1])), "shinobi", at(3, 0)).board[at(2, 0)]).not.toBeNull();
    expect(strengthAt(put([at(2, 0), "centurion", "rival", 5], [at(3, 0), "pikeman", "you", 1]), at(2, 0))).toBe(2);
  });
  it("Shieldmaiden covers whoever is behind her, but not in front", () => {
    const you = put([at(2, 1), "shieldmaiden", "you", 2], [at(3, 1), "king", "you", 2], [at(1, 1), "king", "you", 2]);
    const rival = put([at(1, 1), "shieldmaiden", "rival", 2], [at(0, 1), "king", "rival", 2], [at(2, 1), "king", "rival", 2]);
    expect([at(3, 1), at(1, 1), at(2, 1)].map((i) => isProtected(you, i, "fair"))).toEqual([true, false, false]);
    expect([at(0, 1), at(2, 1), at(1, 1)].map((i) => isProtected(rival, i, "fair"))).toEqual([true, false, false]);
    expect(claimedCells(put([at(2, 1), "shieldmaiden", "you", 2]), "you").has(at(3, 1))).toBe(true);
  });
  it("Shieldmaiden protects those beside her, not herself, and not from the mud", () => {
    const board = put([at(2, 1), "shieldmaiden", "rival", 2], [at(2, 0), "king", "rival", 2]);
    expect(play(normal(["knight"], board), "knight", at(3, 0)).board[at(2, 0)]?.strength).toBe(2);
    expect(play(normal(["knight"], board), "knight", at(3, 1)).board[at(2, 1)]?.strength).toBe(0); // hurt, and only up because of the King
    expect(isProtected(board, at(2, 0), "rain")).toBe(false);
  });
  it("Hoplite gains 1 for each ally beside him, and keeps it in mud", () => {
    const board = put([at(2, 1), "hoplite", "you", 2], [at(2, 0), "king", "you", 2], [at(2, 2), "viking", "you", 2]);
    expect(strengthReports(board, "rain")[at(2, 1)]).toMatchObject({ bogged: false, strength: 5 }); // the King rallies him too
    expect(strengthAt(put([at(2, 1), "hoplite", "you", 2], [at(2, 0), "viking", "rival", 2]), at(2, 1))).toBe(2);
  });
  it("Cavalier charges into an empty space, but not a filled one or the far wall", () => {
    expect(play(normal(["cavalier"], put()), "cavalier", at(3, 0)).board[at(3, 0)]?.strength).toBe(4);
    expect(play(normal(["cavalier"], put([at(2, 0), "slinger", "rival", 2])), "cavalier", at(3, 0)).board[at(3, 0)]?.strength).toBe(2);
    expect(play(normal(["cavalier"], put([at(1, 0), "slinger", "you", 2])), "cavalier", at(0, 0)).board[at(0, 0)]?.strength).toBe(2);
  });
  it("Squire gains 2 beside a lord, once, and only one of yours", () => {
    expect(strengthAt(put([at(3, 1), "squire", "you", 2], [at(3, 0), "knight", "you", 3], [at(2, 1), "cavalier", "you", 2]), at(3, 1))).toBe(4);
    expect(strengthAt(put([at(3, 1), "squire", "you", 2], [at(2, 1), "knight", "rival", 3]), at(3, 1))).toBe(2);
  });
  it("Peasant gains 2 until another of yours joins the road", () => {
    expect(strengthAt(put([at(3, 1), "peasant", "you", 1], [at(0, 1), "viking", "rival", 2]), at(3, 1))).toBe(3);
    expect(strengthAt(put([at(3, 1), "peasant", "you", 1], [at(1, 1), "viking", "you", 2]), at(3, 1))).toBe(1);
  });
  it("Peasant only gains 1 for it in Weather mode, and his card says so", () => {
    const board = put([at(3, 1), "peasant", "you", 1], [at(3, 3), "peasant", "you", 1], [at(2, 3), "viking", "you", 2]);
    expect([at(3, 1), at(3, 3)].map((i) => strengthMap(board, "dry")[i])).toEqual([2, 1]);
    expect(weatherText(warrior("peasant"))).toContain("Only gains 1 for being alone.");
  });
  it("Mythology starts both sides with the same extra coin, whoever goes first", () => {
    for (const first of ["you", "rival"] as const) {
      const s = newGame(3, first, "mythology"), next = reduce(s, { type: "PASS" });
      expect([s.coin[first], next.coin[turnOf(next)]]).toEqual([4, 4]);
    }
  });
});

describe("sound cues", () => {
  const heard = (s: GameState, card: string, cell: number) => cues(s, reduce(s, { type: "PLAY_CARD", card, cell })).map((c) => c.cue);
  const normal = (hand: string[], board: Cell[]) => setup(hand, board, { mode: "normal" });
  it("picks the weapon to suit the warrior, and stays quiet if they hit nobody", () => {
    const board = put([at(2, 0), "samurai", "rival", 4]);
    expect(heard(normal(["knight"], board), "knight", at(3, 0))).toContain("clash");
    expect(heard(normal(["longbowman"], board), "longbowman", at(3, 0))).toContain("arrow");
    expect(heard(normal(["cannoneer"], board), "cannoneer", at(3, 0))).toContain("cannon");
    expect(heard(normal(["knight"], put()), "knight", at(3, 0))).not.toContain("clash");
  });
  it("rings on a shield when an attack is held", () => {
    expect(heard(normal(["knight"], put([at(2, 0), "centurion", "rival", 5])), "knight", at(3, 0))).toContain("shield");
  });
  it("blows a horn at the end of a day, then brings the weather", () => {
    const s = { ...setup([]), ply: 3, first: "rival" as const };
    expect(cues(s, reduce(s, { type: "PASS" })).map((c) => c.cue)).toEqual(["pass", "horn", "rain"]);
  });
  it("ends every match with a win, a defeat or a draw", () => {
    const s = { ...newGame(3, "rival", "normal"), passes: 3 };
    const end = reduce(s, { type: "PASS" });
    expect(cues(s, end).at(-1)?.cue).toBe("draw");
  });
});

describe("battle effects", () => {
  const fx = (card: string, board: Cell[], cell = at(3, 1)) => {
    const s = setup([card], board, { mode: "normal" });
    return battle(s, reduce(s, { type: "PLAY_CARD", card, cell }));
  };
  const kinds = (list: ReturnType<typeof fx>) => list.map((f) => f.type);
  it("flies one arrow per target, and none at empty ground", () => {
    const two = fx("longbowman", put([at(2, 1), "king", "rival", 2], [at(1, 1), "samurai", "rival", 4]));
    expect(two.filter((f) => f.type === "shot").map((f) => f.to)).toEqual([at(2, 1), at(1, 1)]);
    expect(fx("longbowman", put())).toEqual([]);
  });
  it("shakes hardest for the cannon, and marks a held shot", () => {
    const list = fx("cannoneer", put([at(2, 1), "centurion", "rival", 5]));
    expect(list).toContainEqual({ type: "shot", what: "ball", from: at(3, 1), to: at(2, 1), held: true });
    expect(list).toContainEqual({ type: "shake", force: 3, at: 0.34 });
  });
  it("tumbles a routed warrior, but does nothing if they were too strong", () => {
    expect(kinds(fx("shinobi", put([at(2, 1), "king", "rival", 2])))).toEqual(["lunge", "blow", "tumble"]);
    expect(kinds(fx("shinobi", put([at(2, 1), "berserker", "rival", 5])))).toEqual([]);
  });
  it("slides a pushed warrior, pulls captured strength back and throws coins", () => {
    expect(fx("samurai", put([at(2, 1), "king", "rival", 2]))).toContainEqual({ type: "slide", cell: at(1, 1), side: "rival" });
    expect(fx("jaguar-warrior", put([at(2, 1), "king", "rival", 2]))).toContainEqual({ type: "drain", from: at(2, 1), to: at(3, 1) });
    expect(fx("paymaster", put())).toContainEqual({ type: "coins", cell: at(3, 1), count: 2 });
  });
});

describe("attacks that keep going", () => {
  const go = (board: Cell[], action: GameAction = { type: "PASS" }, extra: Partial<GameState> = {}) => {
    const before = { ...setup([], board, { mode: "normal" as const }), first: "rival" as const, ply: 0, ...extra };
    const waiting = reduce(before, action); // Tam's turn ends, and yours is about to begin
    return { before, waiting, after: reduce(waiting, { type: "SKIRMISH" }) };
  };
  const left = (g: GameState, ...cells: number[]) => cells.map((i) => g.board[i]?.strength ?? null);

  it("land at the start of their commander's turn, as a step of their own", () => {
    const { waiting, after } = go(put([at(2, 1), "knight", "you", 3], [at(1, 1), "samurai", "rival", 4]));
    expect([waiting.skirmish, turnOf(waiting), ...left(waiting, at(1, 1), at(2, 1))]).toEqual([true, "you", 4, 3]);
    // Only yours strike. Tam's Samurai gets his chance when it's his turn.
    expect([after.skirmish, turnOf(after), after.ply, ...left(after, at(1, 1), at(2, 1))]).toEqual([undefined, "you", waiting.ply, 3, 3]);
    const theirs = settled(reduce(after, { type: "PASS" }));
    expect(left(theirs, at(1, 1), at(2, 1))).toEqual([3, 2]);
    expect(battle(waiting, after)).toEqual([{ type: "lunge", cell: at(2, 1), side: "you" }, { type: "blow", to: at(1, 1), held: false }]);
    expect(cues(waiting, after).map((c) => c.cue)).toEqual(["clash"]);
  });
  it("don't happen with nobody in front, and only happen once", () => {
    expect(go(put([at(3, 1), "knight", "you", 3], [at(1, 1), "samurai", "rival", 4])).waiting.skirmish).toBeUndefined();
    const { after } = go(put([at(2, 1), "knight", "you", 3], [at(1, 1), "samurai", "rival", 4]));
    expect(reduce(after, { type: "SKIRMISH" })).toBe(after);
  });
  it("can defeat someone, and do nothing to anyone protected", () => {
    const { waiting, after } = go(put([at(2, 1), "berserker", "you", 5], [at(1, 1), "slinger", "rival", 1], [at(2, 2), "knight", "you", 3], [at(1, 2), "centurion", "rival", 5]));
    expect(left(after, at(1, 1), at(1, 2))).toEqual([null, 5]);
    const now = changes(waiting, after);
    expect([now.routed.map((r) => [r.card, r.fell]), now.held.map((h) => h.card), now.played]).toEqual([[["slinger", true]], ["centurion"], null]);
  });
  it("wait for heavy fighters to get out of the mud", () => {
    const board = put([at(2, 1), "knight", "you", 3], [at(1, 1), "samurai", "rival", 4], [at(2, 2), "samurai", "you", 4], [at(1, 2), "king", "rival", 2]);
    expect(left(settled(go(board, { type: "PASS" }, { mode: "weather", skies: ["rain", "rain", "dry", "dry"] }).waiting), at(1, 1), at(1, 2))).toEqual([4, 1]);
  });
  it("come from a long way off, for the Horse Archer", () => {
    const { waiting, after } = go(put([at(3, 1), "horse-archer", "you", 2], [at(2, 1), "squire", "you", 2], [at(0, 1), "samurai", "rival", 4]));
    expect(left(after, at(0, 1), at(2, 1))).toEqual([3, 2]);
    expect(battle(waiting, after)).toEqual([{ type: "shot", what: "arrow", from: at(3, 1), to: at(0, 1), held: false }]);
  });
  it("happen first if a move is made without them", () => {
    const { waiting } = go(put([at(2, 1), "knight", "you", 3], [at(1, 1), "samurai", "rival", 4]));
    expect(settled(reduce(waiting, { type: "PASS" })).board[at(1, 1)]?.strength).toBe(3);
  });
});

describe("where the standard warriors stand", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const standard = WARRIORS.filter((c) => !c.legendary);
  it("has a picture for everyone", () => {
    expect(standard.filter((c) => !eraOf(c.id)).map((c) => c.id)).toEqual([]);
    for (const c of standard) {
      const era = eraOf(c.id);
      expect(existsSync(`public/scenes/${era}.webp`) && css.includes(`.home-${era} `), c.name).toBe(true);
    }
  });
  it("keeps the colour of their kind, and never dresses them as heroes", () => {
    for (const c of standard) expect(look(c).split(" ")[0]).toBe(c.kind);
    expect(standard.some((c) => look(c).includes("legendary"))).toBe(false);
    expect(look(warrior("viking"))).toBe("steady era home-north");
    expect(look(warrior("arthur"))).toBe("steady legendary home-avalon");
  });
});

describe("the order of the cards on show", () => {
  it("changes every time, without losing or repeating anyone", () => {
    const orders = Array.from({ length: 40 }, () => shuffled(HEROES));
    for (const o of orders) expect([...o].sort()).toEqual([...HEROES].sort());
    expect(new Set(orders.map((o) => o.join())).size).toBe(40);
    // Anyone can come first, and nobody has a usual place.
    expect(new Set(Array.from({ length: 1500 }, () => shuffled(HEROES)[0])).size).toBe(HEROES.length);
  });
  it("keeps the last hero you used at the front", () => {
    for (let i = 0; i < 20; i++) expect(shuffledAfter("arthur", HEROES)[0]).toBe("arthur");
    expect([...shuffledAfter("arthur", HEROES)].sort()).toEqual([...HEROES].sort());
    expect(shuffledAfter("nobody", HEROES)).toHaveLength(HEROES.length);
  });
  it("only moves warriors about inside their group", () => {
    const groups = grouped(shuffled(WARRIORS));
    expect(groups.map((g) => g.title)).toEqual(["Legendary heroes", "1 coin", "2 coin", "3 coin", "4 coin"]);
    expect(groups.flatMap((g) => g.items)).toHaveLength(WARRIORS.length);
    expect(groups[0]!.items.every((c) => c.legendary)).toBe(true);
    groups.slice(1).forEach((g, i) => expect(g.items.every((c) => !c.legendary && c.cost === i + 1)).toBe(true));
  });
});

describe("turning sideways", () => {
  const go = (board: Cell[]) => {
    const waiting = reduce({ ...setup([], board, { mode: "normal" as const }), first: "rival" as const, ply: 0 }, { type: "PASS" });
    return { waiting, after: settled(waiting) };
  };
  const left = (g: GameState, ...cells: number[]) => cells.map((i) => g.board[i]?.strength ?? null);
  it("only happens with nobody straight ahead, and picks the weaker of two", () => {
    for (const card of ["berserker", "samurai", "landsknecht"]) {
      const beside = [[at(3, 0), "samurai", "rival", 4], [at(3, 2), "king", "rival", 2]] as const;
      const { waiting, after } = go(put([at(3, 1), card, "you", 4], [...beside[0]], [...beside[1]]));
      expect(left(after, at(3, 0), at(3, 2)), card).toEqual([4, 1]);
      expect(battle(waiting, after)).toEqual([{ type: "lunge", cell: at(3, 1), side: "you", way: 1 }, { type: "blow", to: at(3, 2), held: false }]);
      expect(left(go(put([at(3, 1), card, "you", 4], [...beside[0]], [...beside[1]], [at(2, 1), "knight", "rival", 3])).after, at(3, 0), at(3, 2), at(2, 1))).toEqual([4, 2, 2]);
    }
  });
  it("is beyond those who only fight forwards", () => {
    for (const card of ["knight", "gladiator", "man-at-arms", "horse-archer"])
      expect(go(put([at(3, 1), card, "you", 3], [at(3, 0), "samurai", "rival", 4])).waiting.skirmish, card).toBeUndefined();
  });
  it("never goes round the edge of the field", () => {
    expect(go(put([at(3, 0), "berserker", "you", 5], [at(2, 4), "samurai", "rival", 4])).waiting.skirmish).toBeUndefined();
  });
});

describe("six more legends", () => {
  const go = (card: string, board: Cell[] = put(), cell = at(3, 1), extra: Partial<GameState> = {}) => {
    const before = { ...setup([card], board, { mode: "normal" as const }), ...extra };
    return { before, after: reduce(before, { type: "PLAY_CARD", card, cell }) };
  };
  const left = (g: GameState, ...cells: number[]) => cells.map((i) => g.board[i]?.strength ?? null);

  it("Musashi cuts at everyone close by, on arrival and every turn after", () => {
    const { after } = go("musashi", put([at(2, 0), "samurai", "rival", 4], [at(1, 1), "samurai", "rival", 4], [at(2, 2), "king", "rival", 2], [at(3, 1), "viking", "you", 2]), at(2, 1));
    expect(left(after, at(2, 0), at(1, 1), at(2, 2))).toEqual([3, 3, 1]);
    const waiting = reduce({ ...after, skirmish: undefined }, { type: "PASS" }), again = settled(waiting);
    expect(left(again, at(2, 0), at(1, 1), at(2, 2))).toEqual([2, 2, null]);
    expect(battle(waiting, again).filter((f) => f.type === "blow")).toHaveLength(3);
  });
  it("El Cid gets back up, but only once", () => {
    const { before, after } = go("musketeer", put([at(1, 1), "el-cid", "rival", 2]));
    expect(after.board[at(1, 1)]).toMatchObject({ card: "el-cid", strength: 3, risen: true });
    const now = changes(before, after);
    expect([now.rose.map((r) => r.cell), now.routed]).toEqual([[at(1, 1)], []]);
    expect(cues(before, after).map((c) => c.cue)).toContain("trumpet");
    expect(go("musketeer", put([at(1, 1), "el-cid", "rival", 3]).map((p) => p && { ...p, risen: true })).after.board[at(1, 1)]).toBeNull();
    // Being run off the field isn't the same as falling on it.
    expect(go("guan-yu", put([at(2, 1), "el-cid", "rival", 4])).after.board[at(2, 1)]).toBeNull();
    // Held down past what he gets up with, he can't stay.
    expect(go("pikeman", put([at(2, 1), "el-cid", "rival", 1])).after.board[at(2, 1)]).toBeNull();
  });
  it("Yi Sun-sin fires on the whole row ahead, and nobody behind it", () => {
    const { before, after } = go("yi-sun-sin", put([at(2, 0), "samurai", "rival", 4], [at(2, 4), "knight", "rival", 3], [at(1, 1), "samurai", "rival", 4]));
    expect(left(after, at(2, 0), at(2, 4), at(1, 1))).toEqual([2, 1, 4]);
    expect(battle(before, after).filter((f) => f.type === "shot")).toHaveLength(2);
  });
  it("Tomoe grows when a rival falls, and not when one of yours does", () => {
    const { after } = go("musketeer", put([at(3, 0), "tomoe", "you", 3], [at(1, 1), "slinger", "rival", 2]));
    expect(left(after, at(3, 0))).toEqual([4]);
    expect(strengthReports(after.board, "fair")[at(3, 0)]!.reasons).toEqual([{ from: "trophies", amount: 1 }]);
    const s = { ...setup([], put([at(3, 0), "tomoe", "you", 3], [at(1, 2), "camp-cook", "you", 1]), { mode: "normal" as const, hands: { you: [], rival: ["knight"] } }), first: "rival" as const, ply: 0 };
    expect(left(reduce(s, { type: "PLAY_CARD", card: "knight", cell: at(0, 2) }), at(3, 0), at(1, 2))).toEqual([3, null]);
  });
  it("Arthur and everyone at his table are stronger for each other", () => {
    const board = put([at(2, 1), "arthur", "you", 3], [at(3, 1), "samurai", "you", 4], [at(2, 2), "knight", "you", 3], [at(3, 4), "samurai", "you", 4], [at(1, 1), "samurai", "rival", 4]);
    expect([at(2, 1), at(3, 1), at(2, 2), at(3, 4), at(1, 1)].map((i) => strengthMap(board, "fair")[i])).toEqual([5, 5, 4, 4, 4]);
  });
  it("Blackbeard takes a card, never a hero, and never leaves anyone with two of the same", () => {
    const base = { hands: { you: ["blackbeard", "king"], rival: ["oda", "king", "viking"] }, decks: { you: ["viking", "squire"], rival: ["peasant"] } };
    const { before, after } = go("blackbeard", put(), at(3, 1), base);
    expect([after.hands.you, after.hands.rival, after.decks.you]).toEqual([["king", "viking"], ["oda", "king", "peasant"], ["squire"]]);
    expect(changes(before, after).plundered).toBe("viking");
    expect(go("blackbeard", put(), at(3, 1), { hands: { you: ["blackbeard"], rival: ["oda"] } }).after.hands.you).toEqual([]);
    // The seed decides, so a replay always finds the same card.
    expect(reduce(before, { type: "PLAY_CARD", card: "blackbeard", cell: at(3, 1) })).toEqual(after);
  });
});

describe("the second ten", () => {
  const go = (card: string, board: Cell[] = put(), cell = at(3, 1), extra: Partial<GameState> = {}) => {
    const before = { ...setup([card], board, { mode: "normal" as const }), ...extra };
    return { before, after: reduce(before, { type: "PLAY_CARD", card, cell }) };
  };
  const left = (g: GameState, ...cells: number[]) => cells.map((i) => g.board[i]?.strength ?? null);

  it("Halberdier brings down the mighty, but only scratches the rest", () => {
    expect(left(go("halberdier", put([at(2, 1), "samurai", "rival", 4])).after, at(2, 1))).toEqual([1]);
    expect(left(go("halberdier", put([at(2, 1), "knight", "rival", 3])).after, at(2, 1))).toEqual([2]);
  });
  it("Javelin Thrower lobs three over whoever is in front", () => {
    const { before, after } = go("javelin-thrower", put([at(1, 0), "samurai", "rival", 4], [at(1, 1), "herald", "rival", 2], [at(1, 2), "herald", "rival", 1], [at(2, 1), "viking", "rival", 2]));
    expect(left(after, at(1, 0), at(1, 1), at(1, 2), at(2, 1))).toEqual([3, 1, null, 2]);
    expect(battle(before, after).filter((f) => f.type === "shot")).toHaveLength(3);
  });
  it("Priest heals whoever he reaches at the start of each of your turns, and never too much", () => {
    const s = { ...setup([], put([at(3, 1), "priest", "you", 2], [at(3, 0), "samurai", "you", 2], [at(3, 2), "king", "you", 2], [at(3, 4), "samurai", "you", 1]), { mode: "normal" as const }), first: "rival" as const, ply: 0 };
    const waiting = reduce(s, { type: "PASS" }), after = settled(waiting);
    expect([waiting.skirmish, ...left(after, at(3, 0), at(3, 2), at(3, 4))]).toEqual([true, 3, 2, 1]);
    expect(battle(waiting, after)).toEqual([{ type: "cheer", cell: at(3, 0) }]);
  });
  it("Priest reaches the space behind him too", () => {
    const s = { ...setup([], put([at(2, 1), "priest", "you", 2], [at(3, 1), "samurai", "you", 2], [at(3, 0), "samurai", "you", 2]), { mode: "normal" as const }), first: "rival" as const, ply: 0 };
    expect(left(settled(reduce(s, { type: "PASS" })), at(3, 1), at(3, 0))).toEqual([3, 2]);
  });
  it("Shaman grows each time one of yours is lost, and not for a rival", () => {
    const s = { ...setup([], put([at(3, 0), "shaman", "you", 3], [at(2, 1), "slinger", "you", 1], [at(1, 2), "camp-cook", "you", 1]), { mode: "normal" as const, hands: { you: [], rival: ["knight"] } }), first: "rival" as const, ply: 0 };
    const one = reduce({ ...s, board: s.board.map((p, i) => (i === at(0, 1) ? { card: "viking", side: "rival" as const, strength: 2 } : p)) }, { type: "PLAY_CARD", card: "knight", cell: at(0, 2) });
    expect(left(one, at(3, 0), at(1, 2))).toEqual([4, null]);
    expect(strengthReports(one.board, "fair")[at(3, 0)]).toMatchObject({ strength: 4, reasons: [{ from: "spirits", amount: 1 }] });
    // The same loss never counts twice.
    expect(left(settled(reduce(one, { type: "PASS" })), at(3, 0))).toEqual([4]);
  });
  it("Mamluk gives as good as he gets, from new arrivals and old enemies alike", () => {
    const { before, after } = go("knight", put([at(2, 1), "mamluk", "rival", 3]));
    expect(left(after, at(2, 1), at(3, 1))).toEqual([1, 3]);
    expect(battle(before, after)).toContainEqual({ type: "blow", to: at(3, 1), held: false, late: true });
    expect(left(go("longbowman", put([at(2, 1), "mamluk", "rival", 3])).after, at(2, 1), at(3, 1))).toEqual([2, null]);
    expect(left(go("viking", put([at(2, 2), "mamluk", "rival", 3])).after, at(2, 2), at(3, 1))).toEqual([3, 2]); // never touched him
    const s = { ...setup([], put([at(2, 1), "knight", "you", 3], [at(1, 1), "mamluk", "rival", 3]), { mode: "normal" as const }), first: "rival" as const, ply: 0 };
    expect(left(settled(reduce(s, { type: "PASS" })), at(1, 1), at(2, 1))).toEqual([2, 1]);
  });
  it("Janissary hits harder in company", () => {
    const foe = [at(0, 1), "samurai", "rival", 4] as const;
    expect(left(go("janissary", put([...foe])).after, at(0, 1))).toEqual([3]);
    expect(left(go("janissary", put([...foe], [at(3, 0), "viking", "you", 2], [at(3, 2), "king", "you", 2])).after, at(0, 1))).toEqual([1]);
  });
  it("Lancer hits harder the further he's come", () => {
    const hit = (row: number) => { const { before, after } = go("lancer", put([at(row, 1), "war-elephant", "rival", 7])); return [7 - after.board[at(row, 1)]!.strength, battle(before, after).find((f) => f.type === "lunge")]; };
    expect(hit(2)).toEqual([2, { type: "lunge", cell: at(3, 1), side: "you", rows: 1 }]);
    expect(hit(0)).toEqual([4, { type: "lunge", cell: at(3, 1), side: "you", rows: 3 }]);
  });
  it("Spartan takes a piece of someone with him, however he goes", () => {
    const board = put([at(2, 1), "spartan", "rival", 2], [at(1, 1), "viking", "rival", 2]);
    const { before, after } = go("sapper", board);
    expect(left(after, at(2, 1), at(3, 1), at(1, 1))).toEqual([null, null, 2]);
    expect(changes(before, after).routed.map((r) => r.card).sort()).toEqual(["sapper", "spartan"]);
    expect(left(go("shinobi", board).after, at(2, 1), at(3, 1))).toEqual([null, null]);
    expect(left(go("centurion", put([at(2, 1), "spartan", "rival", 3])).after, at(3, 1))).toEqual([7]);
  });
  it("Conquistador is paid for every space he can take off someone", () => {
    const board = put([at(1, 0), "viking", "rival", 2], [at(1, 1), "viking", "rival", 2]);
    expect(go("conquistador", board).after.coin.you).toBe(6 - 3 + 2);
    expect(go("conquistador").after.coin.you).toBe(3);
  });
});

describe("small attacks", () => {
  const go = (card: string, board: Cell[], cell = at(3, 1), extra: Partial<GameState> = {}) => {
    const before = { ...setup([card], board, { mode: "normal" as const }), ...extra };
    return { before, after: reduce(before, { type: "PLAY_CARD", card, cell }) };
  };
  const s = (g: GameState, ...cells: number[]) => cells.map((i) => g.board[i]?.strength ?? null);

  it("Slinger hits the first rival up the road, however far, and throws a stone to do it", () => {
    const { before, after } = go("slinger", put([at(0, 1), "samurai", "rival", 4], [at(2, 1), "viking", "you", 2]));
    expect(s(after, at(0, 1), at(2, 1))).toEqual([3, 2]);
    expect(battle(before, after)).toContainEqual({ type: "shot", what: "stone", from: at(3, 1), to: at(0, 1), held: false });
    expect(cues(before, after).map((c) => c.cue)).toContain("arrow");
  });
  it("Squire, Viking and Man-at-Arms do 1 straight ahead and still do the rest", () => {
    const board = put([at(2, 1), "samurai", "rival", 4]);
    expect(s(go("squire", board).after, at(2, 1))).toEqual([3]);
    const viking = go("viking", board, at(3, 1), { coin: { you: 6, rival: 3 } }).after;
    expect([...s(viking, at(2, 1)), viking.coin.you]).toEqual([3, 5]); // cost 2, stole 1
    expect(strengthMap(go("man-at-arms", board).after.board, "fair").slice(at(3, 1), at(3, 1) + 1)).toEqual([4]);
    expect(s(go("viking", put([at(2, 1), "centurion", "rival", 5])).after, at(2, 1))).toEqual([5]); // protected
  });
  it("Cavalier rides someone down for 2, or keeps his charge if the way is clear", () => {
    expect(s(go("cavalier", put([at(2, 1), "samurai", "rival", 4])).after, at(2, 1), at(3, 1))).toEqual([2, 2]);
    expect(s(go("cavalier", put()).after, at(3, 1))).toEqual([4]);
  });
  it("Gladiator catches all three in front, and the War Elephant both sides", () => {
    expect(s(go("gladiator", put([at(2, 0), "samurai", "rival", 4], [at(2, 1), "king", "rival", 2], [at(2, 2), "knight", "rival", 3])).after, at(2, 0), at(2, 1), at(2, 2))).toEqual([3, 1, 2]);
    expect(s(go("war-elephant", put([at(3, 0), "samurai", "rival", 4], [at(3, 2), "slinger", "rival", 2], [at(2, 1), "viking", "rival", 2])).after, at(3, 0), at(3, 2), at(2, 1))).toEqual([2, null, 2]);
    const { before, after } = go("war-elephant", put([at(3, 0), "samurai", "rival", 4]));
    expect(battle(before, after)).toContainEqual({ type: "lunge", cell: at(3, 1), side: "you", sideways: true });
  });
  it("says so on the card, with a seal to match", () => {
    expect(skillText(warrior("viking"))).toBe("When played, does 1 damage to a rival straight ahead. Also takes 1 coin from your rival.");
    expect([roleOf(warrior("viking")), roleOf(warrior("squire")), roleOf(warrior("war-elephant")), roleOf(warrior("king"))]).toEqual(["coin", "attack", "attack", null]);
    // Only the Scout, who is all reach.
    expect(WARRIORS.filter((w) => !skillText(w) && !duelText(w)).map((w) => w.id)).toEqual(["scout"]);
  });
});

describe("leaving the field", () => {
  const start = { ...setup(["knight"], put(), { mode: "normal" }) };
  const send = (card: string, board: Cell[], cell = at(2, 1), extra: Partial<GameState> = {}) => {
    const before = { ...start, hands: { you: [card], rival: [] }, board, ...extra };
    return { before, after: reduce(before, { type: "PLAY_CARD", card, cell }) };
  };
  const reach: [number, string, Side, number] = [at(3, 1), "squire", "you", 2];

  it("defeats anyone damage takes to 0, and opens their space up", () => {
    const { before, after } = send("knight", put([at(1, 1), "viking", "rival", 2], reach));
    expect(changes(before, after).routed).toEqual([{ side: "rival", card: "viking", cell: at(1, 1), home: false, fell: true }]);
    expect([after.board[at(1, 1)], claimedCells(after.board, "you").has(at(1, 1))]).toEqual([null, true]);
  });
  it("routs anyone a Pikeman holds down to 0", () => {
    const { before, after } = send("pikeman", put([at(1, 1), "slinger", "rival", 2], reach));
    expect(changes(before, after).routed).toEqual([{ side: "rival", card: "slinger", cell: at(1, 1), home: false }]);
    expect(after.board[at(1, 1)]).toBeNull();
    expect(strengthMap(send("pikeman", put([at(1, 1), "samurai", "rival", 4], reach)).after.board, "fair")[at(1, 1)]).toBe(1); // too strong to rout
  });
  it("routs whoever walks onto a waiting pike", () => {
    const { before, after } = send("slinger", put([at(1, 1), "pikeman", "rival", 2], reach));
    expect([after.board[at(2, 1)], changes(before, after).routed.length]).toEqual([null, 1]);
  });
  it("lets friends keep someone standing, by exactly as much as they're worth, until they're gone", () => {
    const propped = put([at(1, 1), "viking", "rival", 2], [at(0, 1), "king", "rival", 2], reach);
    const { after } = send("knight", propped);
    expect([after.board[at(1, 1)]?.strength, strengthMap(after.board, "fair")[at(1, 1)]]).toEqual([0, 1]);
    // Another blow lands even though none of what's left is his own.
    const again = reduce({ ...after, ply: 2, hands: { you: ["musketeer"], rival: [] }, coin: { you: 6, rival: 0 }, board: after.board.map((p, i) => (i === at(3, 1) ? null : p)) }, { type: "PLAY_CARD", card: "musketeer", cell: at(3, 1) });
    expect(again.board[at(1, 1)]).toBeNull();
    // And if the King goes first, the man he was holding up goes with him.
    const kingless = send("oda", put([at(1, 1), "viking", "rival", 0], [at(0, 1), "king", "rival", 2], reach)).after;
    expect([kingless.board[at(1, 1)], kingless.board[at(0, 1)]]).toEqual([null, null]);
  });
  it("leaves heavy warriors in the mud, but not once the day has dried and a pike is waiting", () => {
    const wet = { ...setup([]), skies: ["rain", "dry", "rain", "dry"] as const, ply: 2, first: "you" as const };
    const board = put([at(1, 1), "squire", "rival", 2], [at(2, 1), "pikeman", "you", 1]);
    const mud = reduce({ ...wet, skies: [...wet.skies], board }, { type: "PASS" });
    expect(mud.board[at(1, 1)]).toBeTruthy();
    const dry = reduce(mud, { type: "PASS" });
    expect(dry.board[at(1, 1)]).toBeNull();
  });
  it("can't touch anyone behind Athena's shield, until it comes down", () => {
    const board = put([at(1, 1), "slinger", "rival", 2], reach);
    board[at(1, 1)] = { ...board[at(1, 1)]!, aegis: true };
    expect(strengthMap(send("pikeman", board).after.board, "fair")[at(1, 1)] ?? null).not.toBe(0);
  });
  it("sends the Immortal home, not to the grave", () => {
    const { after } = send("knight", put([at(1, 1), "immortal", "rival", 2], reach));
    expect([after.board[at(1, 1)], after.hands.rival.includes("immortal")]).toEqual([null, true]);
  });
  it("never leaves anyone standing on 0 out of the mud, in any mode", () => {
    for (const mode of ["normal", "weather", "mythology"] as const) for (let seed = 0; seed < 6; seed++) {
      let g = newGame(seed, "you", mode);
      while (!isOver(g)) {
        g = reduce(g, chooseMove(g, commander("edda")));
        if (!isOver(g)) expect(strengthReports(g.board, groundOf(g)).every((r) => !r || r.bogged || r.strength > 0)).toBe(true);
      }
    }
  });
  it("can claim someone the moment they arrive on cursed ground", () => {
    const g = newGame(5, "you", "mythology");
    const cursedRoad: GameState = { ...g, board: put(), hands: { ...g.hands, you: ["camp-cook"] }, gods: { ...g.gods!, curses: [{ road: 1, side: "you" }] } };
    const after = reduce(cursedRoad, { type: "PLAY_CARD", card: "camp-cook", cell: at(3, 1) });
    expect(after.board[at(3, 1)]).toBeNull();
    expect(changes(cursedRoad, after).routed).toEqual([{ side: "you", card: "camp-cook", cell: at(3, 1), home: false, fell: true }]);
  });
});

describe("the tutorial", () => {
  const blank: MatchState = { ...initial, commander: "tam" };
  /** Plays a lesson the way it asks to be played, and gives back the match after each step. */
  const run = (id: LessonId) => {
    let g = lesson(id).start();
    return lesson(id).steps.map((step) => {
      const move: GameAction | null = step.rival ?? (step.play ? { type: "PLAY_CARD", ...step.play } : step.pass ? { type: "PASS" }
        : step.invoke ? { type: "INVOKE", target: step.invoke } : step.favour ? { type: "CHOOSE_GOD", god: g.gods!.offers.you[1]! } : null);
      if (move) {
        expect(turnOf(g), `${id}: "${step.say}" is out of turn`).toBe(step.rival ? "rival" : "you");
        expect(allows(step, move)).toBe(true);
        const next = settled(reduce(g, move));
        expect(next, `${id}: "${step.say}" can't be done`).not.toBe(g);
        g = next;
      }
      if (step.inspect !== undefined) expect(g.board[step.inspect]).toBeTruthy();
      return g;
    });
  };
  const holds = (g: GameState) => roads(g.board, groundOf(g)).map((r) => r.holder);

  it("can be played through, and every line fits the panel", () => {
    for (const l of LESSONS) {
      run(l.id);
      for (const s of l.steps) expect(s.say.length, s.say).toBeLessThanOrEqual(130);
    }
  });
  it("tells the truth about the basics", () => {
    const states = run("basics");
    /** The match just after the step that starts like this. */
    const after = (words: string) => states[lesson("basics").steps.findIndex((s) => s.say.startsWith(words))]!;
    const row = (g: GameState) => holds(g).map((h) => h ?? "tie");
    expect([holds(after("These are"))[2], holds(after("Now it's"))[2], holds(after("He's taken"))[2]]).toEqual(["you", "rival", "you"]);
    expect(after("He's taken").board[2]!.strength).toBe(2);
    expect(after("Tam's turn again").coin.you).toBe(3); // one short of Joan
    expect(roads(after("Purple").board, "fair")[0]).toMatchObject({ you: 2, rival: 2, holder: null });
    // The Slinger is defeated, and the Spear Thrower answers in kind from the space he left.
    const hit = after("Tam won't wait");
    expect([hit.board[17], row(hit)[2]]).toEqual([null, "rival"]);
    const back = after("Joan can wait");
    expect([back.board[7], row(back)[2]]).toEqual([null, "you"]);
    // The stolen coin is what keeps Tam from his hero.
    expect(after("Let's see").coin.rival + 2).toBeGreaterThanOrEqual(4);
    expect(turnOf(after("He passed"))).toBe("rival");
    expect(after("He passed").coin.rival).toBeLessThan(4);
    expect([after("Now he's").board[18], row(after("Now he's"))[3]]).toEqual([null, "rival"]);
    expect([row(after("That's a fight"))[0], ...row(after("Saving again")).slice(0, 2)]).toEqual(["tie", "you", "you"]);
    const oda = after("Look out");
    expect([row(oda)[4], oda.events.some((e) => e.type === "held" && e.card === "centurion")]).toEqual(["you", true]);
    expect([after("Oda").board[9]!.strength, row(after("Oda"))]).toEqual([3, ["you", "you", "you", "rival", "you"]]);
    // He is hit again as each of your turns starts, while Tam passes.
    expect(["Over to", "That's once"].map((w) => after(w).board[9]!.strength)).toEqual([2, 1]);
    const end = states.at(-1)!;
    expect([isOver(end), points(end).you > points(end).rival + 5]).toEqual([true, true]);
  });
  it("tells the truth about the gods", () => {
    const at = run("mythology");
    expect([holds(lesson("mythology").start())[1], holds(at[1]!)[1], turnOf(at[1]!)]).toEqual(["rival", "you", "you"]);
    const knight = at.findIndex((_, i) => lesson("mythology").steps[i]!.say.startsWith("Tam's Knight"));
    expect([at[knight - 1]!.board[11]!.strength, at[knight - 1]!.board[6]!.card]).toEqual([2, "knight"]);
    expect(at[7]!.gods!.offers.you).toEqual(["athena", "sun-wukong"]);
    expect(at.at(-1)!.gods!.held.you).toBe("sun-wukong");
  });
  it("tells the truth about the weather", () => {
    const at = run("weather"), start = lesson("weather").start();
    expect(strengthReports(start.board, "rain")[7]!.bogged).toBe(true);
    expect(strengthReports(at[2]!.board, "rain")[12]!.reasons).toContainEqual({ from: "weather", amount: 2 });
    expect(at[4]!.horns[0]!.held.filter((h) => h === "you")).toHaveLength(2);
    expect(at[4]!.horns[0]!.held.filter((h) => h === "rival")).toHaveLength(1);
    expect(strengthReports(at[4]!.board, "dry")[7]!.strength).toBeGreaterThan(0);
  });
  it("only accepts what the step asks for, and hands back the match you left", () => {
    const own = newGame(9, "you", "normal");
    let m: MatchState = matchReducer({ ...blank, history: [own], commander: "osric" }, { type: "LEARN", id: "basics" });
    expect([m.screen, m.lesson]).toEqual(["match", { id: "basics", step: 0 }]);
    expect(matchReducer(m, { type: "MOVE", move: { type: "PASS" } })).toBe(m);
    m = matchReducer(m, { type: "NEXT" });
    expect(matchReducer(m, { type: "NEXT" })).toBe(m); // has to play the card
    expect(matchReducer(m, { type: "MOVE", move: { type: "PLAY_CARD", card: "slinger", cell: 16 } })).toBe(m);
    m = matchReducer(m, { type: "MOVE", move: { type: "PLAY_CARD", card: "slinger", cell: 17 } });
    expect(m.lesson!.step).toBe(2);
    const back = matchReducer(m, { type: "GO", screen: "menu" });
    expect([back.lesson, back.commander, back.history]).toEqual([null, "osric", [own]]);
  });
  it("lets a skirmish through without moving the lesson on, and never undoes to the middle of one", () => {
    const g = { ...setup(["viking"], put([at(2, 1), "knight", "you", 3], [at(1, 1), "samurai", "rival", 4]), { mode: "normal" as const }), first: "you" as const, ply: 0, hands: { you: ["viking"], rival: [] } };
    let m: MatchState = { ...blank, screen: "match", history: [g] };
    const move = (x: GameAction) => { m = matchReducer(m, { type: "MOVE", move: x }); };
    move({ type: "PLAY_CARD", card: "viking", cell: at(3, 4) }); move({ type: "SKIRMISH" }); move({ type: "PASS" }); move({ type: "SKIRMISH" });
    expect(m.history).toHaveLength(5);
    expect(matchReducer(m, { type: "UNDO" }).history).toEqual([g]);
    const learning = { ...m, history: m.history.slice(0, 2), lesson: { id: "basics" as const, step: 3 } };
    expect(matchReducer(learning, { type: "MOVE", move: { type: "SKIRMISH" } }).lesson!.step).toBe(3);
  });
});
