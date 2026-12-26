import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chooseMove, commander } from "@/game/ai";
import { ARMIES, armyOf, battleAt, LEVELS, newCampaign, postsOf, recruit, rivalAt, settle, stopOf, twistText, TWISTS, type Campaign, type Difficulty } from "@/game/conquest";
import { groundOf, isOver, points, reduce, turnOf } from "@/game/engine";
import { GOD_IDS } from "@/game/powers";
import { HEROES, warrior, WARRIORS } from "@/game/warriors";
import { canUndo, initial, matchReducer, rivalOf, type MatchState } from "@/components/useMatch";
import type { GameState } from "@/game/types";

const at = (c: Campaign, n: number): Campaign => ({ ...c, at: n });
/** A finished battle with a clear winner, or nobody. */
const ended = (c: Campaign, winner: "you" | "rival" | null): GameState => {
  const s = battleAt(c, 1);
  const board = s.board.map((_, i) => (winner && i === 10 ? { card: "knight", side: winner, strength: 3 } : null));
  return { ...s, board, sky: undefined, passes: 4 };
};

describe("the armies", () => {
  it("gives every hero fifteen different warriors they could really bring", () => {
    expect(Object.keys(ARMIES).sort()).toEqual([...HEROES].sort());
    for (const [hero, army] of Object.entries(ARMIES)) {
      expect(new Set(army.cards).size, hero).toBe(15);
      for (const id of army.cards) expect(warrior(id).legendary, `${hero}: ${id}`).toBeFalsy();
      expect(army.cards.filter((id) => warrior(id).cost === 1).length, hero).toBeGreaterThanOrEqual(3);
      expect(army.posts?.every((id) => army.cards.includes(id)) ?? true, hero).toBe(true);
      expect([!!army.posts, !!army.god], hero).toEqual([army.twist === "posted", army.twist === "god"]);
      if (army.god) expect(GOD_IDS).toContain(army.god);
    }
  });
  it("finds a place for every standard warrior", () => {
    const used = new Set(Object.values(ARMIES).flatMap((x) => x.cards));
    expect(WARRIORS.filter((c) => !c.legendary && !used.has(c.id)).map((c) => c.id)).toEqual([]);
  });
});

describe("the route", () => {
  it("has five rivals, one for each twist, never you, and never two from one place", () => {
    for (const hero of HEROES) for (let seed = 0; seed < 40; seed++) {
      const { route } = newCampaign(hero, "normal", seed);
      expect(route.map((s) => s.twist)).toEqual(TWISTS);
      expect(route.map((s) => s.hero)).not.toContain(hero);
      expect(new Set(route.map((s) => warrior(s.hero).home)).size).toBe(5);
    }
  });
  it("changes from one conquest to the next, and can bring any hero", () => {
    const met = new Set(Array.from({ length: 300 }, (_, i) => newCampaign("joan-of-arc", "easy", i * 101).route.map((s) => s.hero)).flat());
    expect(met.size).toBe(HEROES.length - 1);
  });
});

describe("the battles", () => {
  const c = newCampaign("arthur", "normal", 7);
  const battle = (n: number, difficulty: Difficulty = "normal") => battleAt(at({ ...c, difficulty }, n), 3);
  it("deals each side from their own army and nowhere else", () => {
    const s = battle(0), theirs = stopOf(c).hero;
    expect([...s.hands.you, ...s.decks.you].sort()).toEqual([...armyOf("arthur").cards, "arthur"].sort());
    expect([...s.hands.rival, ...s.decks.rival].sort()).toEqual([...armyOf(theirs).cards, theirs].sort());
    expect(s.heroes).toEqual({ you: "arthur", rival: theirs });
  });
  it("always starts you with your hero, your newest recruit, and someone who costs 1", () => {
    const joined: Campaign = { ...c, army: [...c.army, "samurai"], joined: ["samurai"] };
    for (let seed = 0; seed < 300; seed++) {
      const { hands, decks } = battleAt(joined, seed);
      const dealt = [...hands.you, ...decks.you];
      expect(hands.you.slice(0, 2)).toEqual(["arthur", "samurai"]);
      expect(hands.you.some((id) => warrior(id).cost === 1)).toBe(true);
      expect(new Set(dealt).size).toBe(17);
    }
  });
  it("opens the war chest, by more on Normal", () => {
    const usual = (s: GameState) => 1 + (s.first === "rival" ? 0 : 1);
    // A turn that has already started has brought its own coin.
    const extra = (d: Difficulty) => { const s = battle(1, d); return s.coin.rival - usual(s) - (s.first === "rival" ? 2 : 0); };
    expect([extra("easy"), extra("normal")]).toEqual([1, 2]);
  });
  it("has them dug in, without a second copy up their sleeve", () => {
    for (const d of ["easy", "normal"] as const) {
      const s = battle(2, d), stop = c.route[2]!;
      const standing = s.board.flatMap((p, i) => (p ? [[i, p.side, p.card]] : []));
      expect(standing).toEqual(postsOf(stop, d).map((id, i) => [LEVELS[d].posts === 1 ? 2 : [1, 3][i], "rival", id]));
      for (const [, , id] of standing) expect([...s.hands.rival, ...s.decks.rival]).not.toContain(id);
    }
  });
  it("stays muddy in a Downpour, unless a Druid has a word", () => {
    let s = battle(3);
    expect(groundOf(s)).toBe("rain");
    for (let i = 0; i < 6 && !isOver(s); i++) s = reduce(s, chooseMove(s, commander("edda"), () => 0.5));
    expect(["rain", "dry"]).toContain(groundOf(s));
    const druid: GameState = { ...battle(3), first: "you", ply: 0, skirmish: false, hands: { you: ["druid"], rival: [] }, coin: { you: 6, rival: 0 } };
    const after = reduce(druid, { type: "PLAY_CARD", card: "druid", cell: 15 });
    expect(groundOf(after)).toBe("dry");
  });
  it("counts bogged down warriors for nothing when the score is added up", () => {
    const s = battle(3);
    const board = s.board.map((_, i) => (i === 11 ? { card: "knight", side: "you" as const, strength: 3 } : null));
    expect(points({ ...s, board }).you).toBe(0);
    expect(points({ ...s, board, sky: "dry" }).you).toBe(3);
  });
  it("puts a god beside the last rival, and beside you too on Easy", () => {
    const hard = battle(4), easy = battle(4, "easy"), theirs = armyOf(c.route[4]!.hero).god;
    expect([hard.mode, hard.gods!.held]).toEqual(["mythology", { you: null, rival: theirs }]);
    expect(easy.gods!.held.rival).toBe(theirs);
    expect(GOD_IDS).toContain(easy.gods!.held.you);
    expect(easy.gods!.held.you).not.toBe(theirs);
    expect(hard.gods!.deck).not.toContain(theirs);
  });
  it("says what each twist does", () => {
    for (const hero of HEROES) for (const d of ["easy", "normal"] as const) {
      const text = twistText({ hero, twist: armyOf(hero).twist }, d);
      expect(text.name && text.text).toBeTruthy();
      expect(text.text).not.toMatch(/undefined|\ba [AEIOU]/);
    }
  });
  it("can be played to the end at every stop", () => {
    for (let n = 0; n < 5; n++) {
      let s = battle(n);
      for (let i = 0; i < 400 && !isOver(s); i++) s = reduce(s, chooseMove(s, turnOf(s) === "you" ? commander("edda") : { ...rivalAt(at(c, n)), looksAhead: false }));
      expect(isOver(s)).toBe(true);
    }
  });
});

describe("between battles", () => {
  const c = newCampaign("boudica", "easy", 11);
  it("offers three from the army you beat, and adds the one you choose", () => {
    const won = settle(c, ended(c, "you"));
    expect([won.at, won.phase, won.offers.length]).toEqual([1, "recruit", 3]);
    for (const id of won.offers) { expect(armyOf(c.route[0]!.hero).cards).toContain(id); expect(c.army).not.toContain(id); }
    const next = recruit(won, won.offers[1]!);
    expect([next.phase, next.army.length, next.joined, next.offers]).toEqual(["map", 16, [won.offers[1]], []]);
    expect(recruit(won, "peasant-king")).toBe(won);
  });
  it("still finds three when you already have most of them", () => {
    const greedy: Campaign = { ...c, army: [...new Set([...c.army, ...armyOf(c.route[0]!.hero).cards])] };
    const won = settle(greedy, ended(greedy, "you"));
    expect(new Set(won.offers).size).toBe(3);
    for (const id of won.offers) expect(greedy.army).not.toContain(id);
  });
  it("uses up second chances on Easy, and has none on Normal", () => {
    const once = settle(c, ended(c, "rival")), twice = settle(once, ended(once, "rival"));
    expect([once.chances, once.at, once.phase]).toEqual([1, 0, "map"]);
    expect([twice.chances, settle(twice, ended(twice, "rival")).phase]).toEqual([0, "lost"]);
    const hard = newCampaign("boudica", "normal", 11);
    expect(settle(hard, ended(hard, "rival")).phase).toBe("lost");
  });
  it("fights an even battle again, and ends after the fifth win", () => {
    expect(settle(c, ended(c, null))).toEqual(c);
    expect(settle(at(c, 4), ended(at(c, 4), "you"))).toMatchObject({ at: 5, phase: "won" });
  });
});

describe("a conquest alongside your own match", () => {
  const run = (m: MatchState, ...actions: Parameters<typeof matchReducer>[1][]) => actions.reduce(matchReducer, m);
  const own = run({ ...initial, recalled: true }, { type: "START", commander: "osric", seed: 1, first: "you", heroes: { you: "oda", rival: "caesar" } });
  const set = (d: Difficulty) => run(own, { type: "GO", screen: "menu" }, { type: "ENLIST", difficulty: d }, { type: "SET_OUT", hero: "joan-of-arc", seed: 5 });
  it("keeps both safe while you move between them", () => {
    const out = run(set("easy"), { type: "MARCH", seed: 9 });
    expect([out.screen, out.marching, rivalOf(out).name]).toEqual(["match", true, warrior(out.campaign!.route[0]!.hero).name]);
    const back = run(out, { type: "GO", screen: "conquest" });
    expect([back.marching, back.history, back.commander, rivalOf(back).name]).toEqual([false, own.history, "osric", "Osric"]);
    const again = run(back, { type: "MARCH", seed: 10 });
    expect(again.history).toEqual(out.history); // the same battle, not a fresh deal
  });
  it("only allows undo on Easy, and never after the battle is over", () => {
    const easy = run(set("easy"), { type: "MARCH", seed: 9 }), hard = run(set("normal"), { type: "MARCH", seed: 9 });
    expect([canUndo(easy), canUndo(hard), canUndo(own)]).toEqual([true, false, true]);
    expect(canUndo({ ...easy, history: [ended(easy.campaign!, "rival")] })).toBe(false);
  });
  it("remembers who won, and rests whoever lost", () => {
    const finish = (d: Difficulty, stop: number, winner: "you" | "rival") => {
      const m = set(d), campaign = at(m.campaign!, stop), out = run({ ...m, campaign }, { type: "MARCH", seed: 9 });
      return run({ ...out, history: [ended(campaign, winner)] }, { type: "SETTLE" });
    };
    const lost = finish("normal", 2, "rival"), won = finish("normal", 4, "you");
    expect([lost.campaign!.phase, lost.resting, lost.conquered.normal, lost.screen, lost.history]).toEqual(["lost", "joan-of-arc", [], "conquest", own.history]);
    expect([won.campaign!.phase, won.resting, won.conquered]).toEqual(["won", null, { easy: [], normal: ["joan-of-arc"] }]);
    expect(run(won, { type: "GIVE_UP" })).toMatchObject({ campaign: null, screen: "setup", quest: true });
  });
  it("has a picture and a place for every stop", () => {
    for (const hero of HEROES) { expect(existsSync(`public/scenes/${warrior(hero).home}.webp`), hero).toBe(true); expect(armyOf(hero).place).toBeTruthy(); }
  });
});
