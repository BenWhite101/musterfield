import { describe, expect, it } from "vitest";
import { battle } from "@/game/battle";
import { cues } from "@/game/cues";
import { newGame, raiseFlags, reduce, settled } from "@/game/engine";
import { godTargets } from "@/game/powers";
import type { Cell, GameState, Side } from "@/game/types";
import { duelText, skillText, warrior } from "@/game/warriors";

const at = (row: number, col: number) => row * 5 + col;
const put = (...who: [number, string, Side, number][]): Cell[] => {
  const board = new Array<Cell>(20).fill(null);
  for (const [cell, card, side, strength] of who) board[cell] = { card, side, strength };
  return board;
};
const play = (card: string, board: Cell[], cell = at(3, 1), extra: Partial<GameState> = {}) => {
  const g = newGame(1, "you", "normal");
  const before: GameState = { ...g, board, hands: { you: [card], rival: [] }, coin: { you: 6, rival: 6 }, ...extra };
  return { before, after: reduce(before, { type: "PLAY_CARD", card, cell }) };
};
const call = (god: string, board: Cell[], target: object) => {
  const g = newGame(1, "you", "mythology");
  const before: GameState = { ...g, board, hands: { you: [], rival: [] }, gods: { ...g.gods!, held: { you: god, rival: null } } };
  return { before, after: reduce(before, { type: "INVOKE", target }) };
};
const left = (s: GameState, ...cells: number[]) => cells.map((i) => s.board[i]?.strength ?? null);

describe("the new recruits", () => {
  it("Clubman hits, then knocks them back, still hurt", () => {
    const { after } = play("clubman", put([at(2, 1), "samurai", "rival", 4]));
    expect(left(after, at(2, 1), at(1, 1))).toEqual([null, 3]);
  });
  it("Clubman leaves the protected where they are, says so once, and only fells the weak where they stood", () => {
    const held = play("clubman", put([at(2, 1), "centurion", "rival", 5])).after;
    expect([left(held, at(2, 1)), held.events.filter((e) => e.type === "held").length]).toEqual([[5], 1]);
    const { after } = play("clubman", put([at(2, 1), "camp-cook", "rival", 1]));
    expect(after.events.flatMap((e) => (e.type === "fell" ? [e.cell] : []))).toEqual([at(2, 1)]);
  });
  it("Spear Thrower only hits two spaces ahead", () => {
    const { before, after } = play("spear-thrower", put([at(2, 1), "samurai", "rival", 4], [at(1, 1), "knight", "rival", 4], [at(0, 1), "king", "rival", 2]));
    expect(left(after, at(2, 1), at(1, 1), at(0, 1))).toEqual([4, 1, 2]);
    expect(battle(before, after).filter((f) => f.type === "shot")).toEqual([{ type: "shot", what: "javelin", from: at(3, 1), to: at(1, 1), held: false }]);
    expect(cues(before, after).map((c) => c.cue)).toContain("arrow");
  });
  it("Redcoat fires straight ahead", () => {
    expect(left(play("redcoat", put([at(2, 1), "samurai", "rival", 4])).after, at(2, 1))).toEqual([2]);
  });
  it("Redcoat marches a space at the start of each of your turns, until someone is in the way", () => {
    const pass = (s: GameState) => settled(reduce(s, { type: "PASS" }));
    const { after } = play("redcoat", put([at(0, 1), "king", "rival", 9]));
    const one = pass(after), two = pass(pass({ ...one, passes: 0 }));
    expect([after, one, two].map((s) => s.board.findIndex((p) => p?.card === "redcoat"))).toEqual([at(3, 1), at(2, 1), at(1, 1)]);
    const waiting = reduce({ ...after, passes: 0 }, { type: "PASS" });
    expect([waiting.skirmish, battle(waiting, settled(waiting))]).toEqual([true, [{ type: "march", cell: at(2, 1), side: "you", rows: 1 }]]);
    const stuck = pass(pass({ ...two, passes: 0 }));
    expect([stuck.board[at(1, 1)]?.card, stuck.events[0]?.type]).toEqual(["redcoat", "passed"]);
  });
  it("Redcoats march in step, can march into a pike, and take the flag they stand on", () => {
    const start = (board: Cell[]): GameState => ({ ...newGame(1, "rival", "normal"), board, hands: { you: [], rival: [] } });
    const go = (s: GameState) => settled(reduce(s, { type: "PASS" }));
    const gap = go(start(put([at(3, 1), "redcoat", "you", 3], [at(3, 0), "gladiator", "you", 2], [at(2, 0), "camp-cook", "rival", 1], [at(3, 2), "redcoat", "you", 3], [at(2, 2), "redcoat", "you", 3])));
    expect([at(2, 1), at(2, 2), at(1, 2), at(3, 2)].map((x) => gap.board[x]?.card ?? null)).toEqual(["redcoat", "redcoat", "redcoat", null]);
    const doomed = go(start(put([at(3, 1), "redcoat", "you", 2], [at(1, 1), "pikeman", "rival", 1])));
    expect([doomed.board[at(2, 1)], doomed.events.some((e) => e.type === "fell" && e.routed)]).toEqual([null, true]);
    const flags = go(raiseFlags(start(put([at(3, 1), "redcoat", "you", 3], [at(1, 1), "viking", "rival", 2]))));
    expect(flags.flags![at(2, 1)]).toBe("you");
  });
  it("Trebuchet lobs over whoever is in front", () => {
    const { before, after } = play("trebuchet", put([at(2, 1), "samurai", "rival", 4], [at(1, 1), "knight", "rival", 9], [at(0, 1), "king", "rival", 9]));
    const hit = warrior("trebuchet").jab!.amount;
    expect(left(after, at(2, 1), at(1, 1), at(0, 1))).toEqual([4, 9 - hit, 9 - hit]);
    expect(battle(before, after).filter((f) => f.type === "shot").map((f) => f.type === "shot" && f.what)).toEqual(["boulder", "boulder"]);
    expect(cues(before, after).map((c) => c.cue)).toContain("cannon");
  });
  it("Cannon hits the first rival up the road, and again every turn", () => {
    const { after } = play("cannon", put([at(0, 1), "king", "rival", 9]));
    const a = warrior("cannon").ability, hit = a?.type === "snipe" ? a.amount : 0;
    expect(left(after, at(0, 1))).toEqual([9 - hit]);
    expect(left(settled(reduce(after, { type: "PASS" })), at(0, 1))).toEqual([9 - hit - 1]);
  });
  it("say what they do", () => {
    expect(skillText(warrior("spear-thrower"))).toMatch(/^When played, does \d damage to a rival two spaces ahead\.$/);
    expect(skillText(warrior("trebuchet"))).toMatch(/to rivals two and three spaces ahead\. Can't be moved\.$/);
    expect(skillText(warrior("redcoat"))).toBe("When played, does 2 damage to a rival straight ahead. Each turn, moves forward a space until someone blocks the way.");
    expect(skillText(warrior("cannon"))).toMatch(/however far away\. Can't be moved\.$/);
    expect(duelText(warrior("cannon"))).toBe("Each turn, hits the first rival up the road for 1.");
  });
});

describe("engines that can't be moved", () => {
  const gun = (side: Side = "rival", cell = at(2, 1), strength = 9) => put([cell, "cannon", side, strength]);
  it("stay put when pushed or held to ransom, though the club still hurts", () => {
    expect(left(play("samurai", gun()).after, at(2, 1), at(1, 1))).toEqual([9, null]);
    expect(play("saladin", gun()).after.board[at(2, 1)]?.card).toBe("cannon");
    expect(left(play("clubman", gun()).after, at(2, 1), at(1, 1))).toEqual([8, null]);
  });
  it("can still be captured where they stand", () => {
    expect(play("cleopatra", gun("rival", at(2, 1), 2)).after.board[at(2, 1)]).toMatchObject({ card: "cannon", side: "you" });
  });
  it("stay put whatever the gods try", () => {
    expect(left(call("thor", gun(), { cell: at(2, 1) }).after, at(2, 1), at(1, 1))).toEqual([5, null]);
    expect(left(call("susanoo", gun(), { road: 1 }).after, at(2, 1))).toEqual([8]);
    expect(left(call("quetzalcoatl", gun(), { row: 2, dir: 1 }).after, at(2, 1), at(2, 2))).toEqual([8, null]);
    expect(left(call("mars", gun("you"), { road: 1 }).after, at(2, 1), at(1, 1))).toEqual([10, null]);
    const board = put([at(2, 1), "cannon", "rival", 2], [at(3, 0), "viking", "you", 2], [at(3, 2), "king", "you", 2]);
    expect(godTargets(call("veles", board, {}).before)).toEqual([{ cell: at(3, 0), swap: at(3, 2) }]);
  });
});
