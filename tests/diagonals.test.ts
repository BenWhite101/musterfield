import { describe, expect, it } from "vitest";
import { battle } from "@/game/battle";
import { blows, newGame, openCells, reduce, settled, strengthMap } from "@/game/engine";
import type { Cell, GameState, Side } from "@/game/types";
import { duelText, plainText, warrior } from "@/game/warriors";

const at = (row: number, col: number) => row * 5 + col;
const put = (...who: [number, string, Side, number][]): Cell[] => {
  const board = new Array<Cell>(20).fill(null);
  for (const [cell, card, side, strength] of who) board[cell] = { card, side, strength };
  return board;
};
const state = (board: Cell[], hand: string[] = []): GameState =>
  ({ ...newGame(1, "you", "normal"), board, hands: { you: hand, rival: [] }, coin: { you: 6, rival: 6 } });
const play = (card: string, board: Cell[], cell: number) => {
  const before = state(board, [card]);
  return { before, after: reduce(before, { type: "PLAY_CARD", card, cell }) };
};
const left = (s: GameState, ...cells: number[]) => cells.map((i) => s.board[i]?.strength ?? null);

describe("the cheap diagonals", () => {
  it("Scout opens up both diagonals and two ahead, and says that's all he does", () => {
    const open = openCells(play("scout", put(), at(3, 2)).after.board, "you", "viking");
    expect([at(2, 1), at(2, 3), at(1, 2)].every((x) => open.has(x))).toBe(true);
    expect(open.has(at(2, 2))).toBe(false);
    expect(plainText(warrior("scout"))).toContain("long reach");
  });
  it("Torchbearer lifts friends on all four diagonals, and nobody else", () => {
    const s = strengthMap(put([at(2, 2), "torchbearer", "you", 1], [at(1, 1), "viking", "you", 2], [at(1, 3), "viking", "rival", 2], [at(3, 1), "viking", "you", 2], [at(3, 3), "viking", "you", 2], [at(2, 1), "viking", "you", 2]), "fair");
    expect([at(1, 1), at(1, 3), at(3, 1), at(3, 3), at(2, 1), at(2, 2)].map((x) => s[x])).toEqual([3, 2, 3, 3, 2, 1]);
  });
  it("Falconer goes for the nearest on a diagonal, then the stronger, past his own side", () => {
    expect(left(play("falconer", put([at(2, 1), "samurai", "rival", 4], [at(1, 4), "samurai", "rival", 9]), at(3, 2)).after, at(2, 1), at(1, 4))).toEqual([2, 9]);
    expect(left(play("falconer", put([at(2, 1), "knight", "rival", 3], [at(2, 3), "samurai", "rival", 4]), at(3, 2)).after, at(2, 1), at(2, 3))).toEqual([3, 2]);
    const { before, after } = play("falconer", put([at(2, 3), "viking", "you", 2], [at(1, 4), "samurai", "rival", 4], [at(2, 2), "king", "rival", 5]), at(3, 2));
    expect(left(after, at(1, 4), at(2, 2))).toEqual([2, 5]);
    expect(battle(before, after).filter((f) => f.type === "shot")).toEqual([{ type: "shot", what: "falcon", from: at(3, 2), to: at(1, 4), held: false }]);
  });
  it("Fencer hits the weakest on any diagonal every turn, even behind, and never straight ahead", () => {
    const board = put([at(2, 2), "fencer", "you", 2], [at(1, 2), "king", "rival", 1], [at(1, 1), "samurai", "rival", 4], [at(3, 3), "knight", "rival", 3]);
    const waiting = reduce({ ...state(board), first: "rival" }, { type: "PASS" });
    expect(blows(waiting)).toEqual([{ from: at(2, 2), to: at(3, 3), amount: 1 }]);
    const after = settled(waiting);
    expect(left(after, at(3, 3), at(1, 1), at(1, 2))).toEqual([2, 4, 1]);
    expect(battle(waiting, after)).toContainEqual({ type: "lunge", cell: at(2, 2), side: "you", way: 1 });
    expect(duelText(warrior("fencer"))).toBe("Each turn, hits the weakest rival on any diagonal for 1.");
  });
});
