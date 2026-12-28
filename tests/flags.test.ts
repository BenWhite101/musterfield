import { describe, expect, it } from "vitest";
import { chooseMove, commander } from "@/game/ai";
import { heldGround, isOver, legalMoves, newGame, openCells, raiseFlags, reduce, settled } from "@/game/engine";
import { lesson } from "@/game/lessons";
import { current, initial, matchReducer, type MatchState } from "@/components/useMatch";
import type { Cell, GameAction, GameState, Mode, Side } from "@/game/types";

const at = (row: number, col: number) => row * 5 + col;
const put = (...who: [number, string, Side, number][]) => {
  const board = new Array<Cell>(20).fill(null);
  for (const [cell, card, side, strength] of who) board[cell] = { card, side, strength };
  return board;
};
const match = (board: Cell[], hand: string[], extra: Partial<GameState> = {}): GameState =>
  raiseFlags({ ...newGame(1, "you", "normal"), events: [], coin: { you: 6, rival: 6 }, board, hands: { you: hand, rival: ["camp-cook"] }, ...extra });
const play = (s: GameState, card: string, cell: number) => reduce(s, { type: "PLAY_CARD", card, cell });

describe("flags", () => {
  it("start on each side's own row and nowhere else", () => {
    expect(match(put(), []).flags).toEqual([...Array(5).fill("rival"), ...Array(10).fill(null), ...Array(5).fill("you")]);
  });
  it("go up on every empty space a new warrior reaches, over a rival's", () => {
    const s = match(put([at(0, 2), "samurai", "rival", 4], [at(3, 2), "slinger", "you", 2]), ["knight"]);
    expect([1, 2, 3].map((c) => s.flags![at(1, c)])).toEqual(["rival", "rival", "rival"]);
    const after = play(s, "knight", at(2, 2));
    expect([1, 2, 3].map((c) => after.flags![at(1, c)])).toEqual(["you", "you", "you"]);
    expect(openCells(after.board, "rival", "camp-cook", false, after.flags).has(at(1, 2))).toBe(false);
  });
  it("never change hands on a back row", () => {
    const s = match(put([at(2, 2), "slinger", "you", 2]), ["knight"]);
    expect(play(s, "knight", at(1, 2)).flags!.slice(0, 5)).toEqual(Array(5).fill("rival"));
  });
  it("give the space of anyone defeated to the other side, and outlive whoever planted them", () => {
    const s = match(put([at(1, 1), "herald", "rival", 1], [at(1, 3), "peasant", "rival", 1]), ["musketeer"]);
    expect(s.flags![at(2, 1)]).toBe("rival");
    const after = play(s, "musketeer", at(3, 1));
    expect([after.board[at(1, 1)], after.flags![at(1, 1)]]).toEqual([null, "you"]);
    const kept = play(match(put([at(1, 3), "herald", "rival", 2]), ["musketeer"]), "musketeer", at(3, 3));
    expect(kept.flags![at(1, 3)]).toBe("you");
    // The Steppe Archer planted on roads 1 and 3 before falling, and those flags are still up.
    const archer = play(match(put([at(1, 1), "steppe-archer", "rival", 1]), ["musketeer"]), "musketeer", at(3, 1));
    expect([archer.flags![at(2, 0)], archer.flags![at(2, 2)]]).toEqual(["rival", "rival"]);
  });
  it("change when Saladin sends someone home, or a fight at the start of a turn finishes them", () => {
    const s = match(put([at(1, 2), "camp-cook", "rival", 3], [at(3, 2), "slinger", "you", 2]), ["saladin"]);
    const flags = [...s.flags!]; flags[at(2, 2)] = "you";
    expect(play({ ...s, flags }, "saladin", at(2, 2)).flags![at(1, 2)]).toBe("you");
    const duel = match(put([at(2, 2), "knight", "you", 3], [at(1, 2), "camp-cook", "rival", 1]), [], { skirmish: true });
    expect(settled(duel).flags![at(1, 2)]).toBe("you");
    expect(reduce(duel, { type: "PASS" }).flags![at(1, 2)]).toBe("you");
  });
  it("can be stormed, but only by someone with no ground of their own", () => {
    const board = put(...[0, 1, 2, 3, 4].map((c): [number, string, Side, number] => [at(3, c), "slinger", "you", 2]));
    const s = match(board, ["peasant"]);
    const lost = { ...s, flags: s.flags!.map((f, i) => (i >= 10 && i < 15 ? "rival" as const : f)) };
    expect([heldGround(lost, "you"), openCells(lost.board, "you", "peasant", false, lost.flags).size]).toEqual([0, 5]);
    const one = { ...lost, flags: lost.flags.map((f, i) => (i === at(2, 0) ? "you" as const : f)) };
    expect([...openCells(one.board, "you", "peasant", false, one.flags)]).toEqual([at(2, 0)]);
  });
  it("don't stop Hannibal, and can't be planted on a road Wallace is holding", () => {
    const s = match(put([at(0, 2), "samurai", "rival", 4]), ["hannibal"]);
    expect(openCells(s.board, "you", "hannibal", false, s.flags).has(at(1, 2))).toBe(true);
    const w = match(put([at(1, 2), "wallace", "rival", 4]), ["zulu-warrior", "knight"]);
    expect(play(w, "knight", at(3, 1)).flags![at(2, 2)]).toBe("rival");
  });
  it("keep every match legal to the end, in every mode", () => {
    for (const mode of ["normal", "weather", "mythology"] as Mode[]) for (let seed = 0; seed < 12; seed++) {
      let s = raiseFlags(newGame(seed, seed % 2 ? "you" : "rival", mode)), turns = 0;
      while (!isOver(s) && turns++ < 400) {
        s = reduce(s, chooseMove(s, commander("edda")));
        s.board.forEach((p, i) => { if (p && i >= 5 && i < 15) expect(s.flags![i]).toBe(p.side); });
        expect(s.flags!.slice(0, 5).every((f) => f === "rival") && s.flags!.slice(15).every((f) => f === "you")).toBe(true);
        const ready = settled(s);
        if (!ready.gods?.offers.you.length && !ready.gods?.offers.rival.length) for (const m of legalMoves(ready).slice(0, 3)) expect(reduce(ready, m)).not.toBe(ready);
      }
      expect(isOver(s)).toBe(true);
    }
  });
  it("are taught truthfully", () => {
    let s = lesson("flags").start();
    const states = lesson("flags").steps.map((step) => {
      const move: GameAction | undefined = step.rival ?? (step.play && { type: "PLAY_CARD", ...step.play });
      if (move) { const next = settled(reduce(s, move)); expect(next, step.say).not.toBe(s); s = next; }
      return s;
    });
    expect([6, 7, 8].map((x) => states[0]!.flags![x])).toEqual(["rival", "rival", "rival"]);
    expect([6, 7, 8].map((x) => states[1]!.flags![x])).toEqual(["you", "you", "you"]);
    expect([6, 7, 8].map((x) => states[3]!.flags![x])).toEqual(["rival", "you", "you"]);
    expect([states[4]!.board[9], states[4]!.flags![9]]).toEqual([null, "you"]);
  });
  it("are a switch that's off to begin with, and only changes matches that haven't started", () => {
    const start = { type: "START", commander: "tam", seed: 1, first: "you", heroes: { you: "oda", rival: "caesar" } } as const;
    const off = matchReducer({ ...initial, recalled: true }, start);
    expect(current(off)!.flags).toBeUndefined();
    const flipped = matchReducer(off, { type: "FLAGS", on: true });
    expect([flipped.flags, current(flipped)]).toEqual([true, current(off)]);
    const on = matchReducer(flipped, start);
    expect(current(on)!.flags).toHaveLength(20);
    expect(current(matchReducer(on, { type: "FLAGS", on: false }))!.flags).toHaveLength(20);
    let quest: MatchState = matchReducer({ ...initial, flags: true }, { type: "SET_OUT", hero: "oda", seed: 3 });
    quest = matchReducer({ ...quest, campaign: quest.campaign ?? matchReducer({ ...initial, enlisting: "easy" }, { type: "SET_OUT", hero: "oda", seed: 3 }).campaign }, { type: "MARCH", seed: 5 });
    expect(current(quest)!.flags).toHaveLength(20);
    // Only its own lesson uses them, whatever the switch says.
    expect(current(matchReducer({ ...initial, flags: true }, { type: "LEARN", id: "basics" }))!.flags).toBeUndefined();
    expect(current(matchReducer(initial, { type: "LEARN", id: "flags" }))!.flags).toHaveLength(20);
  });
});
