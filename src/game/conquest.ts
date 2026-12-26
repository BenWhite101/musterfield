/**
 * Conquest mode: one hero, five battles, and an army that grows as it goes. Everything here is plain data and pure
 * functions, like the engine. A battle is an ordinary match with the two armies already picked, so the engine only
 * needs telling how it starts.
 */
import type { Commander } from "./ai";
import { costlessNext, isOver, newGame, points, type Muster } from "./engine";
import { god } from "./gods";
import type { GameState } from "./types";
import { HEROES, warrior, WARRIORS } from "./warriors";

export type Difficulty = "easy" | "normal";
export type Twist = "open" | "chest" | "posted" | "mud" | "god";
export interface Stop { hero: string; twist: Twist }

export interface Campaign {
  hero: string;
  difficulty: Difficulty;
  route: Stop[];
  /** How many battles have been won, which is also the next stop. */
  at: number;
  /** Everyone marching with your hero. */
  army: string[];
  /** The ones who joined along the way, oldest first. The newest starts the next battle in your hand. */
  joined: string[];
  /** Battles you can still lose and fight again. */
  chances: number;
  phase: "map" | "recruit" | "won" | "lost";
  /** Who'd like to join you. Only while choosing. */
  offers: string[];
  seed: number;
  /** The battle you're in the middle of, if you've stepped away from it. */
  battle: GameState[] | null;
}

/** Each stop is a little harder than the last, and each has its own twist. */
export const TWISTS: readonly Twist[] = ["open", "chest", "posted", "mud", "god"];

interface Army {
  /** Where they're waiting for you. */
  place: string;
  twist: Twist;
  /** What they're like to fight, in a few words. */
  style: string;
  cards: readonly string[];
  /** Who's already on the field, when they're dug in. */
  posts?: readonly [string, string];
  /** Who's with them in the last battle. */
  god?: string;
}
const a = (cards: string) => cards.split(" ");

/** One for every hero. It's who you face them with, and who you set out with if you pick them yourself. */
export const ARMIES: Readonly<Record<string, Army>> = {
  "joan-of-arc": { place: "Orléans", twist: "open", style: "A crowd of small warriors, all lifted by her banner.",
    cards: a("peasant squire shieldmaiden camp-cook herald crossbowman knight lancer priest field-surgeon bannerman man-at-arms queen drummer halberdier") },
  marshal: { place: "Pembroke", twist: "open", style: "Tournament knights, lances down.",
    cards: a("squire shieldmaiden camp-cook knight lancer cavalier man-at-arms halberdier herald blacksmith king winged-hussar centurion bannerman crossbowman") },
  spartacus: { place: "Vesuvius", twist: "open", style: "Everyone who costs 1 coin, and they all hit harder.",
    cards: a("slinger squire shieldmaiden peasant camp-cook gladiator net-fighter javelin-thrower spartan berserker jaguar-warrior sapper viking field-surgeon zulu-warrior") },
  "el-cid": { place: "Valencia", twist: "open", style: "Hard to finish off, with coin to spare.",
    cards: a("squire camp-cook slinger knight lancer cavalier conquistador man-at-arms crossbowman priest musketeer paymaster centurion winged-hussar mamluk") },
  musashi: { place: "Ganryu Island", twist: "open", style: "Duellists who keep on striking.",
    cards: a("slinger peasant shieldmaiden samurai shinobi berserker gladiator agojie jaguar-warrior landsknecht javelin-thrower horse-archer sapper halberdier man-at-arms") },
  blackbeard: { place: "Ocracoke", twist: "chest", style: "Thieves and gunners, out for your coin.",
    cards: a("camp-cook slinger peasant privateer viking cannoneer musketeer paymaster quartermaster conquistador sapper berserker cavalier jaguar-warrior shinobi") },
  saladin: { place: "Damascus", twist: "chest", style: "Archers and riders who wear you down.",
    cards: a("slinger camp-cook squire mamluk janissary horse-archer immortal steppe-archer war-elephant lancer longbowman paymaster drummer priest crossbowman") },
  "sun-tzu": { place: "Wu", twist: "chest", style: "Big warriors at a discount.",
    cards: a("camp-cook slinger shieldmaiden crossbowman shinobi herald pikeman blacksmith cavalier berserker quartermaster lancer druid war-elephant winged-hussar") },
  "yi-sun-sin": { place: "Hansan Island", twist: "chest", style: "Cannon and arrows from a long way off.",
    cards: a("cannoneer privateer slinger squire camp-cook longbowman javelin-thrower crossbowman drummer quartermaster shieldmaiden centurion sapper musketeer janissary") },
  caesar: { place: "Alesia", twist: "posted", style: "Legions that hold together.", posts: ["hoplite", "slinger"],
    cards: a("centurion hoplite pikeman net-fighter gladiator slinger squire camp-cook bannerman javelin-thrower field-surgeon sapper paymaster spartan herald") },
  hannibal: { place: "Lake Trasimene", twist: "posted", style: "Elephants, and trouble from every side.", posts: ["javelin-thrower", "shieldmaiden"],
    cards: a("war-elephant slinger camp-cook shieldmaiden spartan hoplite javelin-thrower horse-archer mamluk cavalier net-fighter immortal viking longbowman berserker") },
  lionheart: { place: "Château Gaillard", twist: "posted", style: "Knights behind good walls.", posts: ["longbowman", "squire"],
    cards: a("knight squire shieldmaiden camp-cook crossbowman longbowman man-at-arms king lancer halberdier bannerman priest cavalier centurion field-surgeon") },
  "guan-yu": { place: "Jingzhou", twist: "posted", style: "Polearms that punish anyone strong.", posts: ["pikeman", "slinger"],
    cards: a("pikeman halberdier slinger squire crossbowman cavalier samurai knight blacksmith man-at-arms winged-hussar lancer net-fighter centurion camp-cook") },
  alexander: { place: "Tyre", twist: "posted", style: "A wall of spears that never stops advancing.", posts: ["hoplite", "shieldmaiden"],
    cards: a("hoplite pikeman spartan lancer slinger shieldmaiden camp-cook cavalier immortal war-elephant man-at-arms bannerman squire winged-hussar centurion") },
  wallace: { place: "Stirling Bridge", twist: "mud", style: "Quick on soft ground, and hard to shift.",
    cards: a("pikeman peasant slinger squire viking berserker druid shieldmaiden javelin-thrower longbowman sapper drummer shaman field-surgeon man-at-arms") },
  boudica: { place: "Camulodunum", twist: "mud", style: "Fierce, fast, and everywhere at once.",
    cards: a("druid shaman slinger peasant shieldmaiden viking berserker longbowman javelin-thrower agojie zulu-warrior drummer camp-cook net-fighter horse-archer") },
  aelfred: { place: "Athelney", twist: "mud", style: "Patient, well led, and used to marshes.",
    cards: a("shieldmaiden squire camp-cook slinger longbowman pikeman man-at-arms priest field-surgeon king crossbowman bannerman druid viking knight") },
  genghis: { place: "The Steppe", twist: "mud", style: "Horse archers who never stand still.",
    cards: a("steppe-archer horse-archer slinger peasant camp-cook drummer immortal shinobi mamluk viking longbowman shaman janissary berserker crossbowman") },
  arthur: { place: "Camelot", twist: "god", god: "brigid", style: "A round table of knights who lift each other.",
    cards: a("knight squire shieldmaiden camp-cook king queen priest druid bannerman lancer peasant herald longbowman field-surgeon blacksmith") },
  cleopatra: { place: "Alexandria", twist: "god", god: "ra", style: "Charm first, and the guard second.",
    cards: a("centurion camp-cook slinger peasant hoplite net-fighter mamluk war-elephant queen paymaster immortal herald shinobi spartan priest") },
  oda: { place: "Okehazama", twist: "god", god: "amaterasu", style: "Muskets, then swords.",
    cards: a("samurai shinobi musketeer pikeman slinger shieldmaiden camp-cook landsknecht cannoneer berserker jaguar-warrior blacksmith crossbowman gladiator janissary") },
  tomoe: { place: "Awazu", twist: "god", god: "susanoo", style: "Riders who grow stronger as you fall.",
    cards: a("samurai shinobi horse-archer steppe-archer slinger shieldmaiden peasant longbowman agojie berserker gladiator drummer queen javelin-thrower landsknecht") },
};
export const armyOf = (hero: string) => ARMIES[hero]!;

/** What each difficulty changes. Skill is one entry per stop, from the first to the last. */
export const LEVELS: Readonly<Record<Difficulty, { name: string; about: string; chances: number; undo: boolean; coin: number; posts: number; skill: readonly Pick<Commander, "wobble" | "looksAhead">[] }>> = {
  easy: {
    name: "Easy", about: "Two second chances, gentler rivals, and you can undo.", chances: 2, undo: true, coin: 1, posts: 1,
    skill: [2.4, 2.1, 2, 1.5, 0.9].map((wobble) => ({ wobble, looksAhead: false })),
  },
  normal: {
    name: "Normal", about: "Lose once and it's over. No undo, so think before you deploy.", chances: 0, undo: false, coin: 2, posts: 2,
    skill: [{ wobble: 1.8, looksAhead: false }, { wobble: 1.5, looksAhead: false }, { wobble: 1.4, looksAhead: false }, { wobble: 0.7, looksAhead: false }, { wobble: 0, looksAhead: true }],
  },
};

/* ---------- picking things at random, from a seed so a campaign can be replayed ---------- */

function draw<T>(from: readonly T[], count: number, seed: number): [T[], number] {
  const left = [...from], out: T[] = [];
  while (out.length < count && left.length) {
    let v: number;
    [v, seed] = costlessNext(seed);
    out.push(...left.splice(Math.floor(v * left.length), 1));
  }
  return [out, seed];
}

/** Five rivals, one for each twist. Never yourself, and never two from the same part of the world. */
function plan(hero: string, seed: number): [Stop[], number] {
  const seen = new Set<string>();
  const route: Stop[] = [];
  for (const twist of TWISTS) {
    const pool = HEROES.filter((id) => id !== hero && armyOf(id).twist === twist && !seen.has(warrior(id).home!));
    let pick: string[];
    [pick, seed] = draw(pool, 1, seed);
    // Now and then the early stops use up everywhere a later one could be. Then it's simplest to plan again.
    if (!pick[0]) return plan(hero, seed);
    route.push({ hero: pick[0], twist });
    seen.add(warrior(pick[0]).home!);
  }
  return [route, seed];
}

export function newCampaign(hero: string, difficulty: Difficulty, from: number): Campaign {
  const [route, seed] = plan(hero, from | 0);
  return { hero, difficulty, route, at: 0, army: [...armyOf(hero).cards], joined: [], chances: LEVELS[difficulty].chances, phase: "map", offers: [], seed, battle: null };
}

export const stopOf = (c: Campaign): Stop => c.route[Math.min(c.at, c.route.length - 1)]!;

/** Your rival at the stop you've reached. They go by their hero's name. */
export function rivalAt(c: Campaign): Commander {
  const { hero } = stopOf(c);
  return { id: "edda", name: warrior(hero).name, about: armyOf(hero).style, foresight: 0.6, ...LEVELS[c.difficulty].skill[Math.min(c.at, TWISTS.length - 1)]! };
}

/** Who's already on the field when a rival is dug in. On Easy it's only the lesser of the two. */
export const postsOf = ({ hero }: Stop, difficulty: Difficulty) => (armyOf(hero).posts ?? []).slice(-LEVELS[difficulty].posts);

/** The twist at a stop, as a name and a sentence. */
export function twistText(stop: Stop, difficulty: Difficulty): { name: string; text: string } {
  const { name } = warrior(stop.hero);
  switch (stop.twist) {
    case "open": return { name: "Open field", text: "A straight fight with no surprises." };
    case "chest": return { name: "War chest", text: `${name} starts with ${LEVELS[difficulty].coin} extra coin.` };
    case "posted": {
      const names = postsOf(stop, difficulty).map((id) => `a ${warrior(id).name}`);
      return { name: "Dug in", text: `${name} already has ${names.join(" and ")} on the field.` };
    }
    case "mud": return { name: "Downpour", text: "The middle two rows are mud. Heavy warriors count for nothing there, and nimble ones gain 2 strength." };
    case "god": return { name: "A god's favour", text: `${name} starts with ${god(armyOf(stop.hero).god!).name}. ${difficulty === "easy" ? "The gods send you one too." : "Yours comes after four turns, when the gods make their first offer."}` };
  }
}

/** The battle at the stop you've reached. */
export function battleAt(c: Campaign, seed: number): GameState {
  const stop = stopOf(c), theirs = armyOf(stop.hero), level = LEVELS[c.difficulty];
  const posts = stop.twist === "posted" ? postsOf(stop, c.difficulty) : [];
  const muster: Muster = {
    armies: { you: c.army, rival: theirs.cards.filter((id) => !posts.includes(id)) },
    first: c.joined.at(-1),
    posts,
    coin: stop.twist === "chest" ? level.coin : 0,
    sky: stop.twist === "mud" ? "rain" : undefined,
  };
  const [v, next] = costlessNext(seed);
  const patrons = stop.twist === "god" ? { you: c.difficulty === "easy" ? "random" as const : null, rival: theirs.god! } : undefined;
  return newGame(next, v < 0.5 ? "you" : "rival", patrons ? "mythology" : "normal", { you: c.hero, rival: stop.hero }, patrons, muster);
}

/** What a finished battle does to the campaign. An even score isn't a win, but it isn't a loss either, so you fight it again. */
export function settle(c: Campaign, battle: GameState): Campaign {
  if (!isOver(battle) || c.phase !== "map") return c;
  const p = points(battle);
  if (p.you === p.rival) return { ...c, battle: null };
  if (p.you < p.rival) return c.chances > 0 ? { ...c, battle: null, chances: c.chances - 1 } : { ...c, battle: null, phase: "lost" };
  const at = c.at + 1;
  if (at === c.route.length) return { ...c, battle: null, at, phase: "won" };
  // The army you've just beaten has someone who'd rather be on your side.
  const theirs = armyOf(stopOf(c).hero).cards.filter((id) => !c.army.includes(id));
  let [offers, seed] = draw(theirs, 3, c.seed);
  if (offers.length < 3) {
    let more: string[];
    [more, seed] = draw(WARRIORS.filter((w) => !w.legendary && !c.army.includes(w.id) && !offers.includes(w.id)).map((w) => w.id), 3 - offers.length, seed);
    offers = [...offers, ...more];
  }
  return { ...c, battle: null, at, seed, phase: "recruit", offers };
}

export const recruit = (c: Campaign, card: string): Campaign =>
  c.phase !== "recruit" || !c.offers.includes(card) ? c
    : { ...c, phase: "map", offers: [], army: [...c.army, card], joined: [...c.joined, card] };

/** Heroes who've finished a conquest at each difficulty. */
export type Conquered = Record<Difficulty, string[]>;
