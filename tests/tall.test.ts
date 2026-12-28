import { describe, expect, it } from "vitest";
import { chooseMove, commander } from "@/game/ai";
import { battle } from "@/game/battle";
import { homeRow, isMuddy, isOver, legalMoves, newGame, openCells, points, raiseFlags, reduce, roads, ROWS, rowsOf, settled, TALL_ROWS } from "@/game/engine";
import { godTargets, targetCells } from "@/game/powers";
import { newCampaign } from "@/game/conquest";
import { current, initial, matchReducer, type MatchState } from "@/components/useMatch";
import type { Cell, GameState, Mode, Side } from "@/game/types";

const at = (row: number, col: number) => row * 5 + col;
const put = (...who: [number, string, Side, number][]) => {
  const board = new Array<Cell>(25).fill(null);
  for (const [cell, card, side, strength] of who) board[cell] = { card, side, strength };
  return board;
};
const tall = (mode: Mode = "normal", seed = 1) => newGame(seed, "you", mode, undefined, undefined, undefined, TALL_ROWS);
const match = (board: Cell[], hand: string[], extra: Partial<GameState> = {}): GameState =>
  ({ ...tall(), events: [], coin: { you: 6, rival: 6 }, board, hands: { you: hand, rival: ["camp-cook"] }, ...extra });
const play = (s: GameState, card: string, cell: number) => reduce(s, { type: "PLAY_CARD", card, cell });
const start = (m: MatchState) => matchReducer(m, { type: "START", commander: "edda", seed: 1, first: "you", heroes: { you: "joan-of-arc", rival: "boudica" } });

describe("the tall field", () => {
  it("has five rows, with each side's own row at its end", () => {
    const s = tall();
    expect([s.board.length, rowsOf(s.board), homeRow("you", s.board), homeRow("rival", s.board)]).toEqual([25, 5, 4, 0]);
    expect([...openCells(s.board, "you", "knight")]).toEqual([20, 21, 22, 23, 24]);
    expect([...openCells(s.board, "rival", "knight")]).toEqual([0, 1, 2, 3, 4]);
  });
  it("lets Hannibal go anywhere but the other back row", () => {
    const rows = (side: Side) => [...new Set([...openCells(put(), side, "hannibal")].map((x) => Math.floor(x / 5)))].sort();
    expect([rows("you"), rows("rival")]).toEqual([[1, 2, 3, 4], [0, 1, 2, 3]]);
  });
  it("turns every row but the back ones to mud in the rain", () => {
    const muddy = (board: Cell[]) => Array.from({ length: rowsOf(board) }, (_, r) => isMuddy(at(r, 0), "rain", board));
    expect(muddy(put())).toEqual([false, true, true, true, false]);
    expect(muddy(newGame(1).board)).toEqual([false, true, true, false]);
  });
  it("counts all five rows of a road", () => {
    expect(roads(put([at(0, 1), "centurion", "rival", 2], [at(4, 1), "centurion", "you", 4]), "fair")[1]).toEqual({ you: 4, rival: 2, holder: "you" });
  });
  it("lets a long shot or a lance go the whole way, and shows it", () => {
    const s = match(put([at(0, 1), "war-elephant", "rival", 9]), ["lancer"]);
    const after = play(s, "lancer", at(4, 1));
    // One more empty space on the way than a field of four has, so one more damage.
    expect(9 - after.board[at(0, 1)]!.strength).toBe(5);
    expect(battle(s, after)).toContainEqual({ type: "lunge", cell: at(4, 1), side: "you", rows: 4 });
  });
  it("gives gods the whole of a road, and every row", () => {
    expect(targetCells({ road: 2 }, put())).toEqual([2, 7, 12, 17, 22]);
    const s = { ...tall("mythology"), board: put([at(4, 0), "knight", "rival", 3]) };
    expect(godTargets(s, "you", "quetzalcoatl").map((t) => t.row)).toEqual([4, 4]);
  });
  it("starts flags on the two back rows only", () => {
    expect(raiseFlags(tall()).flags).toEqual([...Array(5).fill("rival"), ...Array(15).fill(null), ...Array(5).fill("you")]);
  });
  it("plays whole matches in each mode, with and without flags", () => {
    for (const mode of ["normal", "weather", "mythology"] as const) for (const flags of [false, true]) {
      let s = flags ? raiseFlags(tall(mode, 7)) : tall(mode, 7);
      for (let n = 0; !isOver(s); n++) {
        expect(n).toBeLessThan(400);
        expect(legalMoves(s).every((m) => m.cell >= 0 && m.cell < 25)).toBe(true);
        s = settled(reduce(s, chooseMove(s, commander("edda"), () => 0.5)));
      }
      expect([s.board.length, points(s).you + points(s).rival > 0]).toEqual([25, true]);
    }
  });
});

describe("the tall field switch", () => {
  it("is off to begin with, and only changes matches that haven't started", () => {
    const usual = start(initial);
    expect(rowsOf(current(usual)!.board)).toBe(ROWS);
    const on = matchReducer(usual, { type: "TALL", on: true });
    expect(current(on)).toBe(current(usual));
    expect(rowsOf(current(start(on))!.board)).toBe(TALL_ROWS);
    expect(current(start({ ...on, flags: true }))!.flags).toHaveLength(25);
  });
  it("leaves lessons and Conquest at four rows", () => {
    const on: MatchState = { ...initial, tall: true };
    expect(rowsOf(current(matchReducer(on, { type: "LEARN", id: "basics" }))!.board)).toBe(ROWS);
    const march = matchReducer({ ...on, campaign: newCampaign("joan-of-arc", "easy", 3) }, { type: "MARCH", seed: 5 });
    expect(rowsOf(current(march)!.board)).toBe(ROWS);
  });
});
