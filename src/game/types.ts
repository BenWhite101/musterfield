export type Side = "you" | "rival";
export type Kind = "heavy" | "nimble" | "steady";
export type Weather = "dry" | "rain";
/** Normal mode has no weather at all, so its ground is always fair. */
export type Ground = Weather | "fair";
/** weather: four horns, added up. normal: one score, once both commanders pass in a row. */
export type Mode = "weather" | "normal" | "mythology";

/** [across, forward]. Forward always points at the other castle. */
export type Offset = readonly [across: number, forward: number];

/** Every card ability is data, so the engine handles each case once. */
export type Ability =
  | { type: "rally"; amount: number } // allies in reach gain strength
  | { type: "hinder"; amount: number } // rivals in reach lose strength
  | { type: "guard" } // allies directly left, right and behind can't be damaged, pushed or routed
  | { type: "unshakeable" } // can't be damaged, pushed or routed
  | { type: "phalanx"; amount: number } // stronger for each ally directly left or right
  | { type: "loyal"; amount: number; to: readonly string[] } // stronger next to any of these allies
  | { type: "alone"; amount: number } // stronger while no other ally is on the road
  | { type: "charge"; amount: number } // on play: stronger for good if the space ahead is empty
  | { type: "longshot"; near: number; far: number } // on play: damages one and two spaces ahead
  | { type: "encircle"; amount: number; both: number } // on play: damages both diagonals, more if both are filled
  | { type: "smite"; amount: number } // on play: warrior straight ahead loses strength for good
  | { type: "volley"; amount: number } // on play: every rival in reach loses strength for good
  | { type: "capture"; amount: number } // on play: takes strength from the rival straight ahead and keeps it
  | { type: "rout"; amount: number } // on play: removes the rival straight ahead if they're this weak or weaker
  | { type: "push" } // on play: push the warrior straight ahead back a space
  | { type: "draw"; amount: number } // on play
  | { type: "coin"; amount: number } // on play
  | { type: "spoils" } // on play: 1 coin for each ally in reach
  | { type: "raid"; amount: number } // on play: takes coin from the rival
  | { type: "income"; amount: number } // every turn, unless bogged down
  | { type: "uprising"; amount: number } // stronger for each other road with an ally on it
  | { type: "banner"; amount: number } // every other ally on the field gains strength
  | { type: "defiant"; amount: number } // stronger for each rival on the same road
  | { type: "fortress" } // nobody on this side of the road can be damaged, pushed or routed
  | { type: "anywhere" } // can be played on any empty space but the rival's own row, claimed or not
  | { type: "ransom"; amount: number } // on play: sends the rival straight ahead back to hand and takes coin
  | { type: "barrage"; amount: number } // on play: damages every rival further up the road
  | { type: "conquer"; amount: number } // on play: takes strength from every rival in reach and keeps it
  | { type: "march"; amount: number } // on play: goes up the road until someone is in the way, and damages a rival who is
  | { type: "legion"; card: string } // on play: brings one of these into each empty space left and right
  | { type: "charm"; limit: number } // on play: the rival straight ahead changes sides if they're this weak or weaker
  | { type: "challenge"; amount: number } // on play: damages the strongest rival on the field
  | { type: "bridge" } // no rival can join this road
  | { type: "snipe"; amount: number } // on play: damages the first rival up the road, however far
  | { type: "sap"; amount: number } // on play: damages the rival straight ahead, protected or not
  | { type: "finish"; amount: number; hurt: number } // on play: damages the rival straight ahead, more if they're already hurt
  | { type: "trample"; amount: number } // on play: damages a rival in each of the next two spaces
  | { type: "facing"; amount: number } // stronger while a rival is straight ahead
  | { type: "surrounded"; amount: number } // stronger for each rival in the eight spaces around
  | { type: "standard"; amount: number } // other allies on the road gain strength
  | { type: "heal" } // on play: allies in reach get back any strength they've lost. After that, the first of them who'd be defeated is left on 1 instead
  | { type: "forge"; amount: number } // on play: your next warrior starts stronger
  | { type: "immortal" } // gets lost strength back after each of their commander's turns, and goes back to hand if routed
  | { type: "honour"; amount: number } // on play: allies in reach gain strength for good
  | { type: "slay" } // on play: routs the rival straight ahead, however strong
  | { type: "discount"; amount: number } // this side's warriors cost less, but never less than 1
  | { type: "freedom"; amount: number } // allies who cost 1 coin gain strength
  | { type: "topple"; amount: number; big: number; from: number } // on play: damages the rival straight ahead, more if they're this strong or stronger
  | { type: "drill"; amount: number } // on play: damages the first rival up the road, more for each ally directly left or right
  | { type: "joust"; amount: number } // on play: damages the first rival up the road, 1 more for each empty space on the way
  | { type: "mend"; amount: number } // every turn: allies in reach get back lost strength
  | { type: "spirits"; amount: number } // stronger for good each time an ally is defeated or routed
  | { type: "riposte"; amount: number } // damages any warrior who damages them
  | { type: "lastStand"; amount: number } // damages the rival straight ahead when they're defeated or routed
  | { type: "undying"; amount: number } // the first time they're brought down to 0, they get back up on this much
  | { type: "broadside"; amount: number } // on play: damages every rival in the row ahead
  | { type: "trophies"; amount: number } // stronger for good each time a rival is defeated or routed
  | { type: "roundTable"; amount: number } // allies directly next to them gain strength, and so do they for each one
  | { type: "plunder" } // on play: takes a card from the other commander's hand
  | { type: "prospect" } // on play: 1 coin for each empty space in reach that a rival could use
  | { type: "beacon"; amount: number } // allies on all four diagonals gain strength
  | { type: "swoop"; amount: number } // on play: damages the nearest rival on either diagonal ahead, however far
  | { type: "advance" } // every turn: moves up a space if it's empty
  | { type: "turnWeather" }; // on play: flip the next day's weather

export type Homeland = "castle" | "classical" | "highland" | "palace" | "egypt" | "japan" | "china" | "steppe" | "korea" | "spain" | "avalon" | "sea";

export interface Warrior {
  id: string;
  number: number;
  name: string;
  kind: Kind;
  cost: number;
  strength: number;
  reach: readonly Offset[];
  ability?: Ability;
  /** A small attack when they're played, on top of whatever else they do. `at` is where it lands. */
  jab?: { amount: number; at: readonly Offset[] };
  /** Keeps attacking at the start of every one of their commander's turns: whoever is straight ahead, or with `far`, the first rival up the road. */
  duel?: { amount: number; far?: boolean; /** With nobody ahead, turns on the weaker rival beside them. */ turns?: boolean; /** Ahead, left and right, all at once. */ all?: boolean; /** The weakest rival on any of the four diagonals, and nobody else. */ diagonal?: boolean };
  /** Too big to shift: nothing pushes, blows, swaps or carries it off its space. It can still be hurt, routed or captured. */
  rooted?: boolean;
  /** Never bogs down, even if heavy. */
  mudproof?: boolean;
  /** Where a hero comes from, which picks the scene behind them. Those from the same part of the world share one. */
  home?: Homeland;
  /** A famous name. Purple card, and a power nobody else has. */
  legendary?: boolean;
  /** Their name in full, where there is room for it. */
  full?: string;
  /** Uses this warrior's picture. */
  lookalike?: string;
  /** What changes in Weather mode. Everything above is how they play in Normal. */
  weather?: { strength: number; ability?: Ability };
  lore: string;
}

export interface Placed {
  card: string;
  side: Side;
  /** Base strength after any permanent change. Weather and support are worked out, never stored. */
  strength: number;
  /** Extra strength they started with, from a smith. Already counted in `strength`. */
  forged?: number;
  /** Extra strength from being knighted. Already counted in `strength`. */
  honoured?: number;
  /** Extra strength from a god. Already counted in `strength`. */
  blessed?: number;
  /** Has already got back up once. */
  risen?: boolean;
  /** A surgeon who has already saved someone. */
  treated?: boolean;
  /** Extra strength from everyone who fell while a shaman, or Tomoe Gozen, was watching. Already counted in `strength`. */
  spirits?: number;
  /** Strength taken for good by the Morrigan. Already counted in `strength`. */
  cursed?: number;
  /** Under Athena's shield, so nothing can hurt or move them, until their commander's next turn. */
  aegis?: boolean;
  /** Huitzilopochtli's chosen: how many more turns they gain strength on. */
  rising?: number;
}

export type Cell = Placed | null;

export interface Horn {
  day: number;
  /** Who held each road when the horn sounded. */
  held: (Side | null)[];
  worth: number;
}

export type GameEvent =
  | { type: "played"; side: Side; card: string; cell: number }
  | { type: "passed"; side: Side; drew?: boolean }
  | { type: "held"; side: Side; card: string; cell: number } // an attack that did nothing
  | { type: "invoked"; side: Side; god: string; /** Whose power it was: their own, unless they're Loki. */ as: string; target: GodTarget }
  | { type: "chose"; side: Side; god: string }
  | { type: "favour" } // the gods have made both sides an offer
  | { type: "fell"; side: Side; card: string; cell: number; /** True if they were sent running or held down to 0, not worn down by damage. */ routed?: boolean }
  | { type: "returned"; side: Side; card: string } // Hades brought them back
  | { type: "marched"; side: Side; from: number; to: number }
  | { type: "stole"; side: Side; amount: number }
  | { type: "income"; side: Side; amount: number }
  | { type: "skirmish"; side: Side; blows: { from: number; to: number }[]; mended: number[] } // warriors who keep going, at the start of a turn
  | { type: "advanced"; side: Side; from: number; to: number } // moved up at the start of a turn
  | { type: "rose"; side: Side; card: string; cell: number; /** Where the surgeon who saved them is standing, if they didn't do it alone. */ by?: number } // brought down to 0, and got back up
  | { type: "plundered"; side: Side; card: string } // a card taken from the other hand
  | { type: "answered"; from: number; to: number } // a blow struck back at an attacker, or with someone's last breath
  | { type: "horn"; horn: Horn }
  | { type: "weather"; weather: Weather };

/** What a power is aimed at. Which parts are filled in depends on the god. */
export interface GodTarget { road?: number; row?: number; dir?: -1 | 1; cell?: number; swap?: number }

/** Mythology mode's half of a match. */
export interface Pantheon {
  /** The one god each side can call on. */
  held: Record<Side, string | null>;
  /** Gods waiting for an answer. Empty when there's nothing to choose. */
  offers: Record<Side, string[]>;
  /** Gods each side has already used, oldest first. */
  spent: Record<Side, string[]>;
  /** Everyone each side has lost for good, latest last, for Hades to bring back. */
  fallen: Record<Side, string[]>;
  /** The last power anyone used, for Loki to copy. */
  last: string | null;
  /** Gods still to come, shared by both sides. */
  deck: string[];
  /** Roads the Morrigan has cursed, and who for. */
  curses: { road: number; side: Side }[];
  /** Whose next warrior Sun Wukong is carrying. */
  leap: Record<Side, boolean>;
  /** What Odin showed each side of the other's hand. Cleared when their turn ends. */
  seen: Record<Side, string[]>;
}

export interface GameState {
  /** Only in Mythology mode. */
  gods?: Pantheon;
  mode: Mode;
  /** Passes in a row. Normal and Mythology end when both sides have passed twice running. */
  passes: number;
  /** Extra cards each side has drawn by passing this match. */
  mustered?: Partial<Record<Side, number>>;
  seed: number;
  rng: number;
  first: Side;
  /** Who each side brought. Missing from matches saved before heroes were picked. */
  heroes?: Record<Side, string>;
  /** Turns taken so far. Day, leader and whose turn it is all follow from this. */
  ply: number;
  board: Cell[];
  /** Whose flag is on each space, which is who can deploy there. Missing from matches played without flags. */
  flags?: (Side | null)[];
  hands: Record<Side, string[]>;
  decks: Record<Side, string[]>;
  coin: Record<Side, number>;
  /** Extra strength waiting for the next warrior each side plays. */
  forge?: Partial<Record<Side, number>>;
  skies: Weather[];
  /** Only set where the weather matters outside Weather mode, like a Downpour in Conquest. It lasts the whole battle. */
  sky?: Weather;
  horns: Horn[];
  /** True at the start of a turn, until warriors who attack or heal every turn have done so. */
  skirmish?: boolean;
  /** What happened during the most recent action, for the UI to show. */
  events: GameEvent[];
}

export type GameAction =
  | { type: "PLAY_CARD"; card: string; cell: number }
  | { type: "CHOOSE_GOD"; god: string }
  | { type: "INVOKE"; target: GodTarget }
  | { type: "PASS" }
  /** Lets this turn's skirmish happen. Nobody chooses it: the turn can't start without it. */
  | { type: "SKIRMISH" };
