import { describe, expect, it } from "vitest";
import { LAST_PLY, MUSTERS, isOver, mustersLeft, newGame, reduce, settled, turnOf } from "../src/game/engine";
import type { GameState, Mode } from "../src/game/types";

const pass = (s: GameState) => settled(reduce(s, { type: "PASS" }));
/** Passes again without letting the match end. */
const keepOn = (s: GameState) => pass({ ...s, passes: 0 });

describe("mustering by passing", () => {
  it("draws an extra card on top of the usual one, in every mode", () => {
    for (const mode of ["normal", "weather", "mythology"] as Mode[]) {
      const s = newGame(5, "you", mode), next = s.decks.you[0]!;
      const after = pass(s);
      expect(after.hands.you, mode).toEqual([...s.hands.you, next]);
      expect(after.decks.you).toEqual(s.decks.you.slice(1));
      expect(after.events[0]).toEqual({ type: "passed", side: "you", drew: true });
      // The rival only gets their usual card for the start of a turn.
      expect(after.hands.rival).toHaveLength(s.hands.rival.length + 1);
    }
  });
  it("works three times a match each", () => {
    let s = newGame(5, "you", "normal");
    const drew: boolean[] = [];
    for (let i = 0; i < 10; i++) { const side = turnOf(s); s = keepOn(s); if (side === "you") drew.push(s.events[0]?.type === "passed" && !!s.events[0].drew); }
    expect(drew).toEqual([true, true, true, false, false]);
    expect(s.mustered).toEqual({ you: MUSTERS, rival: MUSTERS });
  });
  it("playing a card doesn't use one up or give any back", () => {
    const s = pass(pass(newGame(5, "you", "normal")));
    expect(mustersLeft(s)).toBe(2);
    const card = s.hands.you.find((c) => reduce(s, { type: "PLAY_CARD", card: c, cell: 17 }) !== s)!;
    expect(reduce(s, { type: "PLAY_CARD", card, cell: 17 }).mustered).toEqual({ you: 1, rival: 1 });
  });
  it("doesn't draw on the pass that ends the match", () => {
    const last = { ...newGame(5, "you", "normal"), passes: 3 };
    expect(mustersLeft(last)).toBe(0);
    const over = reduce(last, { type: "PASS" });
    expect([isOver(over), over.hands.you.length]).toEqual([true, last.hands.you.length]);
    expect(mustersLeft({ ...newGame(5, "you", "weather"), ply: LAST_PLY - 1 })).toBe(0);
  });
  it("copes with an empty deck", () => {
    const s = newGame(5, "you", "normal"), bare = { ...s, decks: { ...s.decks, you: [] } };
    const after = pass(bare);
    expect([after.hands.you, after.mustered, after.events[0]]).toEqual([s.hands.you, undefined, { type: "passed", side: "you" }]);
  });
});
