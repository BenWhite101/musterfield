import { changes } from "./changes";
import { isOver, points } from "./engine";
import { GODS, type Element } from "./gods";
import type { GameState } from "./types";
import { warrior } from "./warriors";

export type Cue =
  | "start" | "pick" | "aim" | "tap" | "press" | "back" | "fly" | "undo" | "pass" // things you do
  | "land" | "stomp" | "clash" | "arrow" | "cannon" | "shield" | "rout" // things warriors do
  | "coin" | "roll" | "trumpet" | "take" | "lose-road"
  | "favour" | "summon" | "thunder" | "gust" | "crows" // gods
  | "firework" | "finale"
  | "horn" | "rain" | "sun" | "win" | "defeat" | "draw";

export interface TimedCue { cue: Cue; at: number }

/** What each kind of god sounds like when they arrive. */
const VOICE: Record<Element, Cue> = { storm: "thunder", sun: "sun", wind: "gust", fire: "roll", wild: "crows", war: "trumpet", death: "crows", wisdom: "favour" };

const ARCHERS = ["horse-archer", "javelin-thrower", "slinger", "longbowman", "crossbowman", "steppe-archer", "spear-thrower", "falconer"];
/** Anyone whose attack goes off with a bang. */
const GUNS = ["cannon", "trebuchet", "redcoat"];

/**
 * Which sounds a move should make, and when, in seconds. Worked out from the board before and
 * after, like everything else the screen shows, so it can be tested without making any noise.
 */
export function cues(before: GameState, after: GameState): TimedCue[] {
  const out: TimedCue[] = [];
  const add = (cue: Cue, at = 0) => out.push({ cue, at });
  const { invoked, played, marched, effects, routed, turned, held, stolen, flips } = changes(before, after);
  const roadsTurn = (at: number) => {
    if (flips.some((f) => f.to === "you")) add("take", at);
    else if (flips.some((f) => f.to === "rival")) add("lose-road", at);
  };

  const began = after.events[0];
  if (began?.type === "skirmish") {
    const shooting = began.blows.filter((b) => ARCHERS.includes(before.board[b.from]!.card)).length;
    const firing = began.blows.filter((b) => GUNS.includes(before.board[b.from]!.card)).length;
    if (began.blows.length > shooting + firing) add("clash", 0.14);
    if (firing) add("cannon", 0.14);
    if (shooting) add("arrow", 0.14);
    if (began.mended.length) add("sun", 0.2);
    if (after.events.some((e) => e.type === "advanced")) add("roll", 0.05);
    if (held.length) add("shield", 0.34);
    if (after.events.some((e) => e.type === "answered")) add("clash", 0.5);
    if (routed.length) add("rout", 0.2);
    roadsTurn(0.5);
  } else if (began?.type === "chose") add("favour");
  else if (invoked) {
    add("summon");
    add(VOICE[GODS.find((g) => g.id === invoked.as)!.element], 0.75);
    if (held.length) add("shield", 0.8);
    if (routed.length) add("rout", 0.75);
    if (stolen) add("coin", 0.8);
    roadsTurn(1.3);
  } else if (!played) add("pass");
  else {
    const { kind, ability } = warrior(played.card);
    add(kind === "heavy" ? "stomp" : "land");
    const hurt = effects.some((e) => e.side !== played.side && e.to < e.from) || routed.some((r) => r.fell);
    switch (ability?.type) {
      case "smite": case "volley": case "capture": case "encircle": case "longshot": case "barrage":
      case "conquer": case "march": case "challenge":
      case "snipe": case "sap": case "finish": case "trample": case "topple": case "drill": case "joust": case "broadside": case "swoop":
        if (hurt || held.length) add(played.card === "cannoneer" || ability.type === "barrage" || ability.type === "broadside" || (ability.type === "snipe" && !ARCHERS.includes(played.card)) || ability.type === "sap" || ability.type === "drill" ? "cannon" : ARCHERS.includes(played.card) ? "arrow" : "clash", 0.14);
        break;
      case "charm": if (turned.length) add("sun", 0.2); break;
      case "coin": case "spoils": case "prospect": add("coin", 0.16); break;
      case "plunder": add("coin", 0.16); break;
      case "raid": if (stolen) add("coin", 0.16); break;
      case "slay":
      case "ransom":
        if (routed.length || held.length) add("clash", 0.14);
        if (stolen) add("coin", 0.4);
        break;
      case "rally": case "beacon": case "uprising": case "defiant": case "standard": case "facing": case "surrounded": case "freedom": case "spirits": case "trophies": add("roll", 0.12); break;
      case "anywhere": case "banner": case "fortress": case "legion": case "bridge": case "honour": case "discount": case "lastStand": case "undying": case "roundTable": add("trumpet", 0.12); break;
      case "heal": if (effects.some((e) => e.side === played.side && e.to > e.from)) add("sun", 0.2); break;
      case "forge": add("clash", 0.14); break;
      case "draw": add("trumpet", 0.12); break;
    }
    if (warrior(played.card).jab && (hurt || held.length)) add(ARCHERS.includes(played.card) ? "arrow" : GUNS.includes(played.card) ? "cannon" : "clash", 0.14);
    if (after.events.some((e) => e.type === "answered")) add("clash", 0.5);
    if (marched) add("roll", 0.05);
    if (held.length) add("shield", 0.34);
    if (routed.length) add("rout", 0.2);
    roadsTurn(0.5);
  }

  if (after.events.some((e) => e.type === "rose" && e.by === undefined)) add("trumpet", 0.5);
  if (after.events.some((e) => e.type === "rose" && e.by !== undefined)) add("sun", 0.5);
  if (after.events.some((e) => e.type === "favour")) add("favour", 1);

  const horn = after.events.some((e) => e.type === "horn");
  if (horn) add("horn", 0.75);
  for (const e of after.events) if (e.type === "weather") add(e.weather === "rain" ? "rain" : "sun", 1.5);
  if (isOver(after)) {
    const { you, rival } = points(after);
    add(you > rival ? "win" : you < rival ? "defeat" : "draw", horn ? 2.1 : 0.9);
  }
  return out;
}
