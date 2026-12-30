import { newGame, raiseFlags } from "./engine";
import { sameTarget } from "./powers";
import type { Cell, GameAction, GameState, GodTarget, Side } from "./types";

/*
 * The tutorial. Each lesson is a real match on the real engine, with the rival's moves written down
 * and only one thing to do at a time. A test plays them all, so a change to the rules can't quietly break one.
 */

export type LessonId = "basics" | "mythology" | "weather" | "flags";

/** Parts of the screen a step can point at. */
export type Light = "field" | "totals" | "coin" | "skies" | "rival-god" | "patron";

interface Say {
  /** What the coach says. Keep it under about 130 characters, so it fits a small phone. */
  say: string;
  light?: Light;
}
export type Step = Say & {
  /** What moves the lesson on. With none of these, it's a Next button. */
  play?: { card: string; cell: number };
  pass?: true;
  inspect?: number;
  invoke?: GodTarget;
  /** Any of the gods on offer. */
  favour?: true;
  /** What the rival does, by themselves. */
  rival?: GameAction;
};

export interface Lesson {
  id: LessonId;
  name: string;
  about: string;
  start: () => GameState;
  steps: readonly Step[];
  /** Said once it's over, beside the way out. */
  done: string;
}

const put = (...who: [cell: number, card: string, side: Side, strength: number][]): Cell[] => {
  const board = new Array<Cell>(20).fill(null);
  for (const [cell, card, side, strength] of who) board[cell] = { card, side, strength };
  return board;
};
const play = (card: string, cell: number): GameAction => ({ type: "PLAY_CARD", card, cell });

export const LESSONS: readonly Lesson[] = [
  {
    id: "basics",
    name: "The basics",
    about: "Play a whole match, from the first card to the last pass.",
    start: () => ({
      ...newGame(1, "you", "normal", { you: "joan-of-arc", rival: "oda" }),
      hands: { you: ["slinger", "crossbowman", "joan-of-arc", "peasant"], rival: ["samurai", "hoplite", "herald", "longbowman", "oda"] },
      decks: {
        you: ["viking", "spear-thrower", "centurion", "drummer", "man-at-arms", "king", "samurai", "shieldmaiden", "druid"],
        rival: ["musketeer", "squire", "peasant", "druid", "king", "drummer", "slinger", "viking", "knight"],
      },
    }),
    steps: [
      { say: "Welcome, commander. Five roads run up this field. You're at the bottom, and Tam is at the top.", light: "field" },
      { say: "These are your cards. The shield is strength and the coin is cost. Drag the Slinger onto the glowing space.", play: { card: "slinger", cell: 17 } },
      { say: "That road is yours: your total at the bottom beats Tam's at the top. At the end, you score the totals of roads you hold.", light: "totals" },
      { say: "Now it's Tam's turn. Watch where he goes.", rival: play("samurai", 2) },
      { say: "He's taken the road. Blue spaces are where you can go, and your Slinger reaches one ahead. Send in the Crossbowman.", play: { card: "crossbowman", cell: 12 } },
      { say: "His skill hits the two spaces ahead for 2 damage each. That strength is gone for good, so the road is yours again." },
      { say: "Tam's turn again.", rival: play("hoplite", 4) },
      { say: "You can check anyone on the field. Tap Tam's Samurai to see how he got his number.", inspect: 2 },
      { say: "Joan costs 4 coin, and you have 3. You get 2 more every turn. Pass this time to save up, and you'll draw an extra card.", pass: true, light: "coin" },
      { say: "Tam won't wait around.", rival: play("longbowman", 7) },
      { say: "He knocked your Slinger down to 0. Anyone showing 0 leaves the field, so road 3 is Tam's now." },
      { say: "Joan can wait. Red seals attack: put the Spear Thrower on road 3, and he'll hit the rival two spaces ahead.", play: { card: "spear-thrower", cell: 17 } },
      { say: "Got him! One Longbowman defeated, and the road is yours again. Back to Tam.", rival: play("herald", 0) },
      { say: "Purple cards are heroes. You choose one before each match. You can afford Joan now, so put her on road 1.", play: { card: "joan-of-arc", cell: 15 } },
      { say: "All your others gained 1 strength. Road 1 is a tie, and a tie scores nothing for either of you.", light: "totals" },
      { say: "Let's see what Tam does.", rival: { type: "PASS" } },
      { say: "He passed, to save up for his hero. Green seals are about coin. Play the Viking on road 4 to steal 1 of his.", play: { card: "viking", cell: 18 } },
      { say: "Now he's a coin short, so he'll have to do something else.", rival: play("musketeer", 3) },
      { say: "Your Viking's gone. You can't win them all. Blue seals protect: put the Centurion on road 5, where nothing can hurt him.", play: { card: "centurion", cell: 19 } },
      { say: "That's a fight on almost every road. Back to Tam.", rival: { type: "PASS" } },
      { say: "Saving again. Some warriors help others. The Drummer strengthens those either side of him, winning you roads 1 and 2.", play: { card: "drummer", cell: 16 } },
      { say: "Look out, here comes Tam's hero.", rival: play("oda", 9) },
      { say: "Oda couldn't hurt your Centurion, so you still hold road 5. The Man-at-Arms loves a face-off, so send him at Oda.", play: { card: "man-at-arms", cell: 14 } },
      { say: "Four roads out of five! See his crossed swords? He'll hit Oda again at the start of each of your turns. Watch.", light: "totals" },
      { say: "Over to Tam.", rival: { type: "PASS" } },
      { say: "Here he goes: 1 more off Oda, for free. You're well ahead, and the match ends once you've both passed twice in a row. Pass.", pass: true },
      { say: "That's once each. Saving up for a turn never ends a match by itself.", rival: { type: "PASS" } },
      { say: "Another hit, and Tam's second pass. Make yours, and the field is yours.", pass: true },
    ],
    done: "That's all you need for a real match.",
  },
  {
    id: "mythology",
    name: "Mythology",
    about: "Call on a god, then choose your next one.",
    start: () => {
      const s = newGame(1, "you", "mythology", { you: "joan-of-arc", rival: "oda" }, { you: "zeus", rival: "thor" });
      return {
        ...s, ply: 6, coin: { you: 3, rival: 2 }, events: [],
        board: put([1, "samurai", "rival", 4], [6, "knight", "rival", 3], [3, "herald", "rival", 2], [11, "crossbowman", "you", 3], [16, "slinger", "you", 2]),
        hands: { you: ["cavalier", "joan-of-arc", "peasant", "shieldmaiden"], rival: ["viking", "king", "oda"] },
        gods: { ...s.gods!, deck: ["athena", "sun-wukong", "ra", "mars", ...s.gods!.deck.filter((id) => !["athena", "sun-wukong", "ra", "mars"].includes(id))] },
      };
    },
    steps: [
      { say: "This is a Normal match with gods. You pick one alongside your hero, and they wait beside your hand.", light: "patron" },
      { say: "Tam is winning road 2. Tap Zeus, tap that road, then call on him. Or drag him onto it.", invoke: { road: 1 } },
      { say: "2 damage each, and the road is yours. Zeus is used up, but gods are free, so you still have your turn." },
      { say: "Play a card as usual. Put the Cavalier on road 4.", play: { card: "cavalier", cell: 18 } },
      { say: "Tam's Knight has crossed swords, so at the start of Tam's turns he hits whoever's in front of him: your Crossbowman." },
      { say: "Tam has a god as well. They're beside his score, and you can tap them in a match to see what's coming.", light: "rival-god" },
      { say: "And here he comes.", rival: { type: "INVOKE", target: { cell: 11 } } },
      { say: "Thor defeated your Crossbowman, and gods are free, so Tam still gets his turn.", rival: play("viking", 0) },
      { say: "Every four turns, the gods offer you both a favour. Tap each one to read about them, then choose.", favour: true },
      { say: "You can only hold one. If yours is unused when the next favour comes, you can keep them or swap." },
      { say: "One last thing. Using a god starts the count of passes again, so your rival always gets to reply. No sneaky endings." },
    ],
    done: "You're ready for the gods.",
  },
  {
    id: "weather",
    name: "Weather",
    about: "Mud, the forecast, and the horn that ends each day.",
    start: () => ({
      ...newGame(1, "you", "weather", { you: "joan-of-arc", rival: "oda" }),
      ply: 2, coin: { you: 4, rival: 1 }, events: [], skies: ["rain", "dry", "rain", "dry"],
      board: put([7, "cannoneer", "rival", 3], [17, "slinger", "you", 1], [15, "shieldmaiden", "you", 2]),
      hands: { you: ["privateer", "joan-of-arc", "peasant", "samurai"], rival: ["viking", "king", "oda"] },
    }),
    steps: [
      { say: "This is the forecast. A battle lasts four days, with two turns each per day. Today, it rains.", light: "skies" },
      { say: "Rain turns the middle rows to mud. Tam's Cannoneer is heavy, so he's bogged down and counts for nothing." },
      { say: "Nimble warriors love it, and gain 2 strength in mud. Put the Privateer on the glowing space.", play: { card: "privateer", cell: 12 } },
      { say: "Steady warriors aren't bothered by mud. Colours tell them apart: grey is heavy, green is nimble, yellow is steady." },
      { say: "Tam has the last turn of the day.", rival: play("viking", 4) },
      { say: "The horn ends the day, and every road you hold scores a point. You held two and Tam held one.", light: "skies" },
      { say: "Today is dry, so his Cannoneer counts again. Always check tomorrow's weather before you commit." , light: "field" },
      { say: "The last day scores double, so save something for it. After four days, the most points wins." },
    ],
    done: "That's the hard mode. Good luck out there.",
  },
  {
    id: "flags",
    name: "Flags",
    about: "An extra rule. Win ground, steal it back, and shut your rival out.",
    start: () => raiseFlags({
      ...newGame(1, "you", "normal", { you: "joan-of-arc", rival: "oda" }),
      ply: 4, coin: { you: 6, rival: 2 }, events: [],
      board: put([2, "samurai", "rival", 4], [9, "peasant", "rival", 1], [17, "slinger", "you", 2]),
      hands: { you: ["knight", "musketeer", "joan-of-arc", "shieldmaiden"], rival: ["viking", "king", "oda"] },
    }),
    steps: [
      { say: "A flag shows who can deploy on a space. Yours are blue and Tam's are red. Nobody can use a bare space until they reach it.", light: "field" },
      { say: "Warriors plant flags on every empty space they reach, even over a rival's. Put the Knight on the glowing space.", play: { card: "knight", cell: 12 } },
      { say: "Three of Tam's spaces are yours now. He can't use them unless he wins them back." },
      { say: "And that's just what he'll try.", rival: play("viking", 1) },
      { say: "His Viking took one back. Next, that Peasant on road 5. The Musketeer can hit him from your own row.", play: { card: "musketeer", cell: 19 } },
      { say: "Defeated! Beat someone away from their back row, and the space they stood on is yours too.", light: "field" },
      { say: "Flags stay up even if the warrior who planted them falls. And back rows never change hands, so you can always get back in." },
      { say: "No ground left? Then you can storm any space your warriors reach, even one with Tam's flag on it." },
    ],
    done: "Switch Flags on from the home screen to play your matches this way.",
  },
];

export const lesson = (id: LessonId): Lesson => LESSONS.find((l) => l.id === id)!;

/** Whether a move is the one this step is waiting for. */
export function allows(step: Step | undefined, move: GameAction): boolean {
  if (move.type === "SKIRMISH") return true; // it isn't anyone's choice, so it isn't a step
  if (!step) return false;
  if (step.rival) return JSON.stringify(step.rival) === JSON.stringify(move);
  switch (move.type) {
    case "PLAY_CARD": return step.play?.card === move.card && step.play.cell === move.cell;
    case "PASS": return !!step.pass;
    case "INVOKE": return !!step.invoke && sameTarget(step.invoke, move.target);
    case "CHOOSE_GOD": return !!step.favour;
  }
}
