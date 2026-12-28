"use client";
import { useEffect, useReducer } from "react";
import { chooseMove, commander, type Commander, type CommanderId } from "@/game/ai";
import { battleAt, LEVELS, newCampaign, recruit, rivalAt, settle, type Campaign, type Conquered, type Difficulty } from "@/game/conquest";
import { isOver, newGame, raiseFlags, reduce, ROWS, TALL_ROWS, turnOf } from "@/game/engine";
import { allows, lesson, type LessonId } from "@/game/lessons";
import type { GameAction, GameState, GodTarget, Mode, Side } from "@/game/types";

/**
 * Two layers of state. The match itself is GameState, changed only by the pure engine.
 * This wraps it with what the screen needs: history for undo, and what's selected.
 */
export interface MatchState {
  screen: "menu" | "setup" | "rules" | "lessons" | "match" | "conquest";
  mode: Mode;
  /** True when Conquest is the one ticked, instead of a mode. */
  quest: boolean;
  commander: CommanderId;
  /** The extra rule, for matches that haven't started yet. One already being played keeps the rules it began with. */
  flags: boolean;
  /** Five rows instead of four, for matches that haven't started yet. Conquest and the lessons are always four. */
  tall: boolean;
  history: GameState[];
  card: string | null;
  cell: number | null;
  /** A rival move being shown. It only counts once the card lands. */
  showing: GameAction | null;
  /** True while the last rival move is being shown again. */
  replay: boolean;
  /** Set while you choose a hero to face this rival with. */
  picking: CommanderId | null;
  /** The god you're reading about. If they're yours, tapping the field aims them. */
  god: string | null;
  aim: GodTarget | null;
  /** Set during the tutorial: which lesson, and how far in. */
  lesson: { id: LessonId; step: number } | null;
  /** Your conquest, if you've set out on one. Its battle is only on the board while `marching`. */
  campaign: Campaign | null;
  marching: boolean;
  /** Set while you choose who to lead a new conquest. */
  enlisting: Difficulty | null;
  /** Who finished a conquest, and whoever lost the last one, who sits the next one out. */
  conquered: Conquered;
  resting: string | null;
  /** True once anything saved has been read, so it's never overwritten first. */
  recalled: boolean;
  /** Your own match, kept safe while a lesson or a conquest is on the board. */
  stash: Pick<MatchState, "commander" | "history" | "mode"> | null;
}

export type MatchAction =
  | { type: "MUSTER"; commander: CommanderId }
  | { type: "STAND_DOWN" }
  | { type: "LEARN"; id: LessonId }
  | { type: "NEXT" }
  | { type: "QUEST" }
  | { type: "ENLIST"; difficulty: Difficulty }
  | { type: "SET_OUT"; hero: string; seed: number }
  | { type: "MARCH"; seed: number }
  | { type: "SETTLE" }
  | { type: "RECRUIT"; card: string }
  | { type: "GIVE_UP" }
  | { type: "RECALL"; saved: Partial<Pick<MatchState, "campaign" | "conquered" | "resting" | "flags" | "tall">> | null }
  | { type: "START"; commander: CommanderId; seed: number; first: Side; heroes: Record<Side, string>; patrons?: Record<Side, string> }
  | { type: "RESUME"; saved: Pick<MatchState, "commander" | "history"> }
  | { type: "MODE"; mode: Mode }
  | { type: "FLAGS"; on: boolean }
  | { type: "TALL"; on: boolean }
  | { type: "GO"; screen: MatchState["screen"] }
  | { type: "PICK"; card: string }
  | { type: "AIM"; cell: number }
  | { type: "READ"; god: string }
  | { type: "POINT"; target: GodTarget | null }
  | { type: "TAKE"; card: string }
  | { type: "HOVER"; cell: number | null }
  | { type: "LET_GO" }
  | { type: "SHOW"; move: GameAction }
  | { type: "REPLAY"; on: boolean }
  | { type: "MOVE"; move: GameAction }
  | { type: "UNDO" };

export const initial: MatchState = { screen: "menu", mode: "normal", quest: false, commander: "edda", flags: false, tall: false, history: [], card: null, cell: null, showing: null, replay: false, picking: null, god: null, aim: null, lesson: null, stash: null, campaign: null, marching: false, enlisting: null, conquered: { easy: [], normal: [] }, resting: null, recalled: false };

export const current = (m: MatchState) => m.history.at(-1);

/** The step of the tutorial being played, if there is one. */
export const stepOf = (m: MatchState) => (m.lesson ? lesson(m.lesson.id).steps[m.lesson.step] : undefined);
const onward = (m: MatchState) => m.lesson && { ...m.lesson, step: m.lesson.step + 1 };

/** Whoever is across the field: a commander, or a hero in a conquest. */
export const rivalOf = (m: MatchState): Commander => (m.marching && m.campaign ? rivalAt(m.campaign) : commander(m.commander));
/** Whether taking a move back is allowed at all. A conquest decides for itself, and never once a battle is over. */
export const canUndo = (m: MatchState) => !m.marching || (LEVELS[m.campaign!.difficulty].undo && !isOver(current(m)!));

/** A new match, with flags if they're switched on. */
const begin = (m: MatchState, s: GameState) => (m.flags ? raiseFlags(s) : s);

/** Steps away from a conquest's battle, keeping it for later, and puts your own match back. */
const fallBack = (m: MatchState): Partial<MatchState> =>
  m.marching ? { campaign: { ...m.campaign!, battle: m.history }, ...m.stash, stash: null, marching: false } : {};

export function matchReducer(m: MatchState, a: MatchAction): MatchState {
  const clear = { card: null, cell: null, showing: null, replay: false, picking: null, enlisting: null, god: null, aim: null };
  switch (a.type) {
    case "MUSTER":
      return { ...m, picking: a.commander };
    case "STAND_DOWN":
      return { ...m, picking: null, enlisting: null };
    case "LEARN":
      return {
        ...m, ...clear, screen: "match", commander: "tam", history: [lesson(a.id).start()], lesson: { id: a.id, step: 0 },
        stash: m.stash ?? { commander: m.commander, history: m.history, mode: m.mode },
      };
    case "NEXT": {
      const step = stepOf(m);
      if (!step || step.play || step.pass || step.invoke || step.favour || step.rival) return m;
      return { ...m, ...clear, lesson: onward(m) };
    }
    case "QUEST":
      return { ...m, quest: true };
    case "ENLIST":
      return { ...m, enlisting: a.difficulty };
    case "SET_OUT":
      return m.enlisting ? { ...m, ...clear, quest: true, screen: "conquest", campaign: newCampaign(a.hero, m.enlisting, a.seed) } : m;
    case "MARCH":
      if (m.campaign?.phase !== "map" || m.marching) return m;
      return {
        ...m, ...clear, screen: "match", marching: true, history: m.campaign.battle ?? [begin(m, battleAt(m.campaign, a.seed))],
        stash: { commander: m.commander, history: m.history, mode: m.mode },
      };
    case "SETTLE": {
      const now = current(m);
      if (!m.marching || !now || !isOver(now)) return m;
      const campaign = settle(m.campaign!, now);
      const { hero, difficulty, phase } = campaign;
      const { conquered } = m;
      return {
        ...m, ...clear, ...m.stash, stash: null, marching: false, screen: "conquest", campaign,
        conquered: phase === "won" && !conquered[difficulty].includes(hero) ? { ...conquered, [difficulty]: [...conquered[difficulty], hero] } : conquered,
        resting: phase === "lost" ? hero : phase === "won" ? null : m.resting,
      };
    }
    case "RECRUIT":
      return m.campaign ? { ...m, campaign: recruit(m.campaign, a.card) } : m;
    case "GIVE_UP":
      return m.marching ? m : { ...m, ...clear, campaign: null, quest: true, screen: "setup" };
    case "RECALL":
      return { ...m, ...a.saved, recalled: true };
    case "START":
      return { ...m, ...clear, screen: "match", commander: a.commander, history: [begin(m, newGame(a.seed, a.first, m.mode, a.heroes, a.patrons, undefined, m.tall ? TALL_ROWS : ROWS))] };
    case "RESUME":
      return {
        ...m, ...clear, screen: "menu", commander: a.saved.commander,
        // Matches saved before there were two modes were all Weather.
        history: a.saved.history.map((g) => ({ ...g, mode: g.mode ?? "weather", passes: g.passes ?? 0 })),
      };
    case "FLAGS":
      return { ...m, flags: a.on };
    case "TALL":
      return { ...m, tall: a.on };
    case "MODE":
      return { ...m, mode: a.mode, quest: false };
    case "GO":
      if (m.lesson) return { ...m, ...clear, ...m.stash, lesson: null, stash: null, screen: a.screen };
      if (m.marching) return { ...m, ...clear, ...fallBack(m), screen: a.screen };
      // Going back into a match picks its mode again, so "Play again" repeats the right one.
      return { ...m, ...clear, screen: a.screen, mode: a.screen === "match" ? (current(m)?.mode ?? m.mode) : m.mode };
    case "PICK":
      return { ...m, card: m.card === a.card ? null : a.card, cell: null, god: null, aim: null };
    case "AIM":
      return { ...m, cell: m.cell === a.cell ? null : a.cell, god: null, aim: null };
    case "READ":
      return { ...m, god: m.god === a.god ? null : a.god, aim: null, card: null, cell: null };
    case "POINT":
      return { ...m, aim: a.target };
    case "TAKE":
      return { ...m, card: a.card, cell: null, god: null, aim: null };
    case "HOVER":
      return m.card ? { ...m, cell: a.cell } : m;
    case "LET_GO":
      return { ...m, card: null, cell: null, god: null, aim: null };
    case "SHOW":
      return { ...m, showing: a.move };
    case "REPLAY":
      return { ...m, ...clear, replay: a.on };
    case "MOVE": {
      const now = current(m);
      if (!now) return m;
      // A lesson only takes the move it asked for.
      if (m.lesson && !allows(stepOf(m), a.move)) return m;
      const after = reduce(now, a.move);
      return after === now ? m : { ...m, ...clear, history: [...m.history, after], lesson: a.move.type === "SKIRMISH" ? m.lesson : onward(m) };
    }
    case "UNDO": {
      if (!canUndo(m)) return m;
      // Step back to the last time it was your turn.
      let i = m.history.length - 2;
      while (i >= 0 && (turnOf(m.history[i]!) !== "you" || m.history[i]!.skirmish)) i--;
      return i < 0 ? m : { ...m, ...clear, history: m.history.slice(0, i + 1) };
    }
  }
}

const KEY = "musterfield-match-v1";
const CONQUEST = "musterfield-conquest-v1";
const FLAGS = "musterfield-flags";
const TALL = "musterfield-tall";

export function useMatch() {
  const [match, dispatch] = useReducer(matchReducer, initial);
  const game = current(match);

  // Pick up a match left unfinished. Storage can be missing or blocked, so never rely on it.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) dispatch({ type: "RESUME", saved: JSON.parse(raw) });
    } catch { /* start fresh */ }
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(CONQUEST) ?? "null"); } catch { /* no conquest to go back to */ }
    let flags = false, tall = false;
    try { flags = localStorage.getItem(FLAGS) === "on"; tall = localStorage.getItem(TALL) === "on"; } catch { /* they start off */ }
    dispatch({ type: "RECALL", saved: { ...saved, flags, tall } });
  }, []);

  useEffect(() => {
    if (!match.recalled) return;
    const { conquered, resting } = match;
    const campaign = match.marching ? { ...match.campaign, battle: match.history } : match.campaign;
    try { localStorage.setItem(CONQUEST, JSON.stringify({ campaign, conquered, resting })); } catch { /* playing still works */ }
    // Only what gets saved matters here, not what's selected.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.recalled, match.campaign, match.marching, match.history, match.conquered, match.resting]);

  useEffect(() => {
    if (!match.recalled) return;
    try {
      localStorage.setItem(FLAGS, match.flags ? "on" : "off");
      localStorage.setItem(TALL, match.tall ? "on" : "off");
    } catch { /* just for this visit */ }
  }, [match.recalled, match.flags, match.tall]);

  useEffect(() => {
    if (!game || match.lesson || match.marching) return; // lessons aren't worth saving, and mustn't replace a match that is
    try {
      if (isOver(game)) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, JSON.stringify({ commander: match.commander, history: match.history }));
    } catch { /* playing still works */ }
  }, [game, match.commander, match.history, match.lesson, match.marching]);

  // The rival waits long enough for you to see what your move did, and longer after a horn.
  // Then its card is shown travelling to the board, and landing is what makes the move.
  const step = stepOf(match);
  // A turn opens with whatever happens every turn, once the last move has had time to sink in.
  useEffect(() => {
    if (!game?.skirmish || match.screen !== "match" || match.replay) return;
    const slow = game.events.some((e) => e.type === "horn") ? 2600 : 1250;
    const t = setTimeout(() => dispatch({ type: "MOVE", move: { type: "SKIRMISH" } }), slow);
    return () => clearTimeout(t);
  }, [game, match.screen, match.replay]);

  useEffect(() => {
    if (game?.skirmish) return;
    if (match.lesson) {
      // In a lesson the rival's moves are written down.
      const move = step?.rival;
      if (!move || match.screen !== "match" || match.showing) return;
      const t = setTimeout(() => dispatch({ type: "SHOW", move }), 1500);
      return () => clearTimeout(t);
    }
    if (!game || match.screen !== "match" || match.showing || match.replay || isOver(game) || turnOf(game) !== "rival") return;
    const horn = game.events.some((e) => e.type === "horn");
    // Give a god's work time to be seen. Picking a favour has nothing to show, so it just happens.
    const waiting = !!game.gods?.offers.rival.length;
    const awed = game.events[0]?.type === "invoked";
    const t = setTimeout(() => {
      const move = chooseMove(game, rivalOf(match));
      dispatch(move.type === "CHOOSE_GOD" ? { type: "MOVE", move } : { type: "SHOW", move });
    }, horn ? 2800 : awed ? 2100 : waiting ? 1500 : 1300);
    return () => clearTimeout(t);
  }, // eslint-disable-next-line react-hooks/exhaustive-deps
  [game, match.commander, match.campaign, match.marching, match.screen, match.showing, match.replay, match.lesson, step]);

  return { match, game, dispatch };
}
