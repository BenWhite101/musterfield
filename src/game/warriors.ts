import type { Ability, Ground, Homeland, Kind, Offset, Warrior } from "./types";

const F: Offset = [0, 1];
const FF: Offset = [0, 2];
const FFF: Offset = [0, 3];
const L: Offset = [-1, 0];
const R: Offset = [1, 0];
const B: Offset = [0, -1];
const FL: Offset = [-1, 1];
const FR: Offset = [1, 1];
const BL: Offset = [-1, -1];
const BR: Offset = [1, -1];
/** Everywhere from one space behind to two ahead, on three roads. */
const HORDE: Offset[] = [2, 1, 0, -1].flatMap((f) => [-1, 0, 1].map((a): Offset => [a, f])).filter(([a, f]) => a || f);

const w = (
  number: number,
  name: string,
  kind: Kind,
  cost: number,
  strength: number,
  reach: readonly Offset[],
  lore: string,
  ability?: Ability,
  weather?: Warrior["weather"],
  mudproof?: boolean,
): Warrior => ({
  id: name.toLowerCase().replace("æ", "ae").replace(/\s+/g, "-"),
  number, name, kind, cost, strength, reach, lore, ability, weather, mudproof,
});

const legend = (home: Homeland, hero: Warrior, full?: string): Warrior => ({ ...hero, home, legendary: true, full });

export const WARRIORS: readonly Warrior[] = [
  w(1, "Slinger", "nimble", 1, 2, [F], "Carries a strip of leather and every good pebble in the valley.", { type: "snipe", amount: 1 }, { strength: 1, ability: { type: "snipe", amount: 1 } }),
  w(2, "Longbowman", "nimble", 2, 2, [F, FF], "Started training at seven. Has one very strong shoulder.", { type: "longshot", near: 1, far: 2 }, { strength: 1, ability: { type: "longshot", near: 1, far: 2 } }),
  w(3, "Drummer", "nimble", 2, 2, [L, R, F], "Nobody marches out of step twice.", { type: "rally", amount: 1 }, { strength: 1, ability: { type: "rally", amount: 1 } }),
  w(4, "Net Fighter", "nimble", 3, 3, [F, FL, FR], "Fights with a trident and a fisherman's patience.", { type: "hinder", amount: 1 }, { strength: 2, ability: { type: "hinder", amount: 1 } }),
  w(5, "Zulu Warrior", "nimble", 3, 3, [L, R, FL, FR], "Closes in from both sides like the horns of a bull.", { type: "encircle", amount: 1, both: 2 }, { strength: 2, ability: { type: "encircle", amount: 1, both: 2 } }),
  { ...w(6, "Berserker", "nimble", 4, 5, [F], "Left the armour at home. Brought the bear.", { type: "smite", amount: 3 }, { strength: 4, ability: { type: "smite", amount: 3 } }), duel: { amount: 1, turns: true } },
  w(7, "Druid", "nimble", 4, 5, [F, L, R], "Asks the sky for a favour, and usually gets it.", { type: "rally", amount: 1 }, { strength: 4, ability: { type: "turnWeather" } }),
  { ...w(8, "Squire", "heavy", 1, 2, [F], "The sword is borrowed. So are the boots.", { type: "loyal", amount: 2, to: ["knight", "king", "cavalier"] }), jab: { amount: 1, at: [F] } },
  w(9, "Shieldmaiden", "heavy", 1, 2, [L, R, B], "Holds the line and the people on either side of it.", { type: "guard" }),
  { ...w(10, "Cavalier", "heavy", 2, 2, [F, L], "Rode in late, because of the hat.", { type: "charge", amount: 2 }), jab: { amount: 2, at: [F] } },
  w(11, "Hoplite", "heavy", 2, 2, [F, FF], "Eight feet of spear, and friends on both sides.", { type: "phalanx", amount: 1 }, undefined, true),
  w(12, "Centurion", "heavy", 4, 7, [F], "Has marched through worse mud than this.", { type: "unshakeable" }, { strength: 6, ability: { type: "unshakeable" } }, true),
  { ...w(13, "Knight", "heavy", 4, 5, [F, FL, FR], "Takes an hour to dress and a second to charge.", { type: "smite", amount: 2 }), duel: { amount: 1 } },
  { ...w(14, "War Elephant", "heavy", 4, 6, [L, R, F], "Crossed the mountains. Did not enjoy the mountains."), jab: { amount: 2, at: [L, R] } },
  w(15, "Peasant", "steady", 1, 1, [FL, FR], "Would rather be getting the hay in.", { type: "alone", amount: 2 }, { strength: 1, ability: { type: "alone", amount: 1 } }),
  w(16, "Pikeman", "steady", 2, 1, [F], "The trick is to stand still and be very long.", { type: "hinder", amount: 3 }),
  w(17, "Herald", "steady", 2, 2, [F], "Announces help before it has agreed to come.", { type: "draw", amount: 1 }),
  w(18, "King", "steady", 3, 2, [L, R, F, B], "Everyone fights harder when he's watching.", { type: "rally", amount: 1 }),
  { ...w(19, "Landsknecht", "steady", 3, 3, [F, FF], "Paid by the month, dressed for a parade.", { type: "coin", amount: 1 }), duel: { amount: 1, turns: true } },
  { ...w(20, "Samurai", "steady", 4, 4, [F, FL, FR], "One step forward. You take one back.", { type: "push" }), duel: { amount: 1, turns: true } },
  w(21, "Crossbowman", "nimble", 3, 3, [F, FF], "Slow to load. You only notice once.", { type: "volley", amount: 2 }, { strength: 2, ability: { type: "volley", amount: 2 } }),
  w(22, "Shinobi", "nimble", 2, 2, [F, L, R], "Was never here.", { type: "rout", amount: 3 }, { strength: 1, ability: { type: "rout", amount: 3 } }),
  w(23, "Jaguar Warrior", "nimble", 2, 2, [F], "Earned the pelt one captive at a time.", { type: "capture", amount: 2 }, { strength: 1, ability: { type: "capture", amount: 2 } }),
  w(24, "Cannoneer", "heavy", 3, 3, [F, FL, FR], "Can no longer hear you, but is sure you're impressed.", { type: "volley", amount: 1 }),
  w(25, "Steppe Archer", "steady", 3, 2, [FL, FR], "Shoots best while leaving.", { type: "volley", amount: 2 }),
  w(26, "Quartermaster", "heavy", 3, 1, [F], "Armies march on lists.", { type: "income", amount: 1 }),
  w(27, "Paymaster", "heavy", 3, 2, [F, L], "The most popular person in camp, once a month.", { type: "coin", amount: 2 }),
  w(28, "Camp Cook", "steady", 1, 1, [F], "The ladle has seen more battles than the general.", { type: "coin", amount: 1 }),
  { ...w(29, "Viking", "steady", 2, 2, [F], "No horns on the helmet. Your silver in the boat.", { type: "raid", amount: 1 }), jab: { amount: 1, at: [F] } },
  w(30, "Privateer", "nimble", 3, 3, [L, R, F], "It isn't piracy if you kept the letter.", { type: "spoils" }, { strength: 2, ability: { type: "spoils" } }),
  w(44, "Musketeer", "steady", 3, 3, [F], "One shot, then thirty seconds of hoping.", { type: "snipe", amount: 3 }),
  { ...w(45, "Man-at-Arms", "heavy", 2, 2, [F, FL], "Doesn't need the sword. Has brought several.", { type: "facing", amount: 2 }), jab: { amount: 1, at: [F] }, duel: { amount: 1 } },
  { ...w(46, "Bannerman", "steady", 2, 1, [F, L, R], "If the flag's still up, so are we.", { type: "standard", amount: 1 }), full: "Standard Bearer" },
  w(47, "Field Surgeon", "steady", 2, 2, [L, R, B], "Will tell you it won't hurt. It will.", { type: "heal" }),
  w(48, "Sapper", "steady", 2, 2, [F], "Why climb the wall when you can remove it?", { type: "sap", amount: 2 }),
  { ...w(49, "Gladiator", "nimble", 4, 2, [F, FL, FR], "Does his best work surrounded.", { type: "surrounded", amount: 1 }, { strength: 1, ability: { type: "surrounded", amount: 1 } }), jab: { amount: 1, at: [FL, F, FR] }, duel: { amount: 1 } },
  w(50, "Agojie", "nimble", 3, 3, [F, L, R], "Dahomey's finest. She'll finish what you started.", { type: "finish", amount: 2, hurt: 4 }, { strength: 2, ability: { type: "finish", amount: 2, hurt: 4 } }),
  w(51, "Blacksmith", "heavy", 2, 1, [F], "Never been in a battle. Has been in every battle.", { type: "forge", amount: 2 }),
  { ...w(52, "Immortal", "steady", 2, 3, [F, R], "One of ten thousand. Always exactly ten thousand.", { type: "immortal" }, { strength: 2, ability: { type: "immortal" } }), full: "Persian Immortal" },
  { ...w(53, "Winged Hussar", "heavy", 4, 5, [F, FF], "You hear the feathers first.", { type: "trample", amount: 2 }), name: "Hussar", full: "Winged Hussar" },
  w(54, "Queen", "steady", 3, 2, [L, R, F, B, FL, FR, [-1, -1], [1, -1]], "Moves where she likes. Everyone else adjusts.", { type: "honour", amount: 1 }),
  w(58, "Halberdier", "heavy", 2, 2, [F, FR], "An axe, a spear and a hook. He couldn't decide either.", { type: "topple", amount: 1, big: 3, from: 4 }),
  { ...w(59, "Horse Archer", "nimble", 2, 2, [F, L, R], "Don't chase him. That's what he wants."), duel: { amount: 1, far: true } },
  { ...w(60, "Javelin Thrower", "nimble", 2, 2, [F, FL], "Wears the pelt so his officers can see who's being brave.", undefined, { strength: 1 }), jab: { amount: 1, at: [[-1, 2], FF, [1, 2]] } },
  w(61, "Priest", "steady", 2, 2, [L, R, F, B], "Prays for both sides. Slightly louder for yours.", { type: "mend", amount: 1 }),
  w(62, "Shaman", "steady", 3, 3, [F, L, R], "Siberia's go-between. The ancestors have opinions.", { type: "spirits", amount: 1 }),
  w(63, "Mamluk", "steady", 3, 3, [F, FL, FR], "Stopped the Mongols. Would like that remembered.", { type: "riposte", amount: 2 }),
  w(64, "Janissary", "steady", 2, 2, [F, L], "Goes to war with a musket, a band and his own spoon.", { type: "drill", amount: 1 }, { strength: 1, ability: { type: "drill", amount: 1 } }),
  w(65, "Lancer", "heavy", 4, 5, [F, FF], "Just needs a bit of a run-up.", { type: "joust", amount: 2 }, { strength: 3, ability: { type: "joust", amount: 2 } }),
  w(66, "Spartan", "heavy", 3, 3, [F, L, R], "Comes home with his shield, or on it.", { type: "lastStand", amount: 3 }),
  w(67, "Conquistador", "heavy", 3, 3, [F, FL, FR], "Asked about the gold before he said hello.", { type: "prospect" }),
  { ...w(74, "Clubman", "steady", 2, 3, [F, L], "Had one idea. It was a good one.", { type: "push" }), jab: { amount: 1, at: [F] } },
  { ...w(75, "Spear Thrower", "nimble", 2, 2, [F, FR], "Added a stick to the spear. The spear went twice as far.", undefined, { strength: 1 }), jab: { amount: 3, at: [FF] } },
  { ...w(76, "Redcoat", "steady", 3, 3, [F, FF], "Can be seen from three counties away. That's the idea.", { type: "advance" }), jab: { amount: 2, at: [F] } },
  { ...w(77, "Trebuchet", "heavy", 3, 2, [F, L, R], "Took a week to build. The wall took a second."), jab: { amount: 4, at: [FF, FFF] }, rooted: true },
  { ...w(78, "Cannon", "heavy", 3, 1, [F, FF], "Nobody argues with it twice.", { type: "snipe", amount: 4 }), duel: { amount: 1, far: true }, rooted: true },
  w(79, "Scout", "nimble", 1, 1, [FL, FR, FF], "Saw it first. Told everyone about it second."),
  w(80, "Torchbearer", "steady", 1, 1, [F, FR], "Everyone wants to stand near him. Not too near.", { type: "beacon", amount: 1 }),
  w(81, "Falconer", "nimble", 2, 2, [FL, FR], "The bird does the work. He holds the glove.", { type: "swoop", amount: 2 }, { strength: 1, ability: { type: "swoop", amount: 2 } }),
  { ...w(82, "Fencer", "nimble", 2, 2, [FL, FR, BL, BR], "Never comes at you straight.", undefined, { strength: 1 }), duel: { amount: 1, diagonal: true } },
  legend("highland", w(31, "Boudica", "steady", 4, 3, [F, L, R], "Said no to Rome, then asked who else would like to.", { type: "uprising", amount: 1 })),
  legend("classical", w(32, "Hannibal", "heavy", 4, 5, [F, L, R], "Everyone was watching the coast. He took the Alps.", { type: "anywhere" }, undefined, true)),
  legend("palace", w(33, "Saladin", "nimble", 4, 4, [F, FL, FR], "Wins the day, then sees you safely home.", { type: "ransom", amount: 1 }, { strength: 3, ability: { type: "ransom", amount: 1 } })),
  legend("japan", w(34, "Oda", "steady", 4, 4, [F, FF], "Brought muskets to a sword fight.", { type: "barrage", amount: 2 }), "Oda Nobunaga"),
  legend("castle", w(35, "Joan of Arc", "nimble", 4, 2, [F, L, R], "Seventeen, and already telling the generals what to do.", { type: "banner", amount: 1 }, { strength: 1, ability: { type: "banner", amount: 1 } })),
  legend("castle", w(36, "Lionheart", "heavy", 4, 3, [F, FL, FR], "Richard likes his odds best when they're terrible.", { type: "defiant", amount: 2 }), "Richard the Lionheart"),
  legend("castle", w(37, "Ælfred", "steady", 4, 5, [F, L, R, B], "Saved a kingdom. Burned some cakes.", { type: "fortress" }), "Ælfred the Great"),
  legend("steppe", w(38, "Genghis", "nimble", 4, 2, HORDE, "Went for a ride and came back with a continent.", { type: "conquer", amount: 1 }, { strength: 1, ability: { type: "conquer", amount: 1 } }), "Genghis Khan"),
  legend("classical", w(39, "Alexander", "nimble", 4, 4, [F, FL, FR], "Asked what was over the next hill, every time.", { type: "march", amount: 2 }, { strength: 3, ability: { type: "march", amount: 2 } }), "Alexander the Great"),
  legend("classical", w(40, "Caesar", "steady", 4, 4, [F, L, R], "Came with friends. Should have checked which ones.", { type: "legion", card: "legionary" }), "Julius Caesar"),
  legend("egypt", w(41, "Cleopatra", "steady", 4, 3, [F, L, R], "You came to fight her. You'll leave working for her.", { type: "charm", limit: 3 })),
  legend("castle", w(42, "Marshal", "heavy", 4, 4, [F, FL, FR], "Beat every knight he met, then asked who was next.", { type: "challenge", amount: 3 }), "William Marshal"),
  legend("highland", w(43, "Wallace", "steady", 4, 4, [F, L, R], "Picked a narrow bridge and waited.", { type: "bridge" }), "William Wallace"),
  legend("china", w(55, "Guan Yu", "heavy", 4, 4, [F, L, R], "One swing. That was the whole meeting.", { type: "slay" })),
  legend("china", w(56, "Sun Tzu", "steady", 4, 3, [F, L, R], "Won this one before you sat down.", { type: "discount", amount: 1 })),
  legend("classical", w(57, "Spartacus", "nimble", 4, 3, [F, FL, FR], "Walked out of the arena and took everyone with him.", { type: "freedom", amount: 2 }, { strength: 2, ability: { type: "freedom", amount: 2 } })),
  { ...legend("japan", w(68, "Musashi", "nimble", 4, 3, [F, L, R], "Sixty duels, no defeats. Late for most of them.", undefined, { strength: 2 }), "Miyamoto Musashi"), jab: { amount: 1, at: [L, F, R] }, duel: { amount: 1, all: true } },
  legend("spain", w(69, "El Cid", "heavy", 4, 5, [F, FL, FR], "Won his last battle after he'd died. Nobody told the enemy.", { type: "undying", amount: 3 })),
  legend("korea", w(70, "Yi Sun-sin", "steady", 4, 4, [F, L, R], "He had thirteen ships. They had a hundred and thirty-three. He won.", { type: "broadside", amount: 2 })),
  { ...legend("japan", w(71, "Tomoe", "nimble", 4, 3, [F, FL, FR], "Said to be worth a thousand warriors. Possibly an undercount.", { type: "trophies", amount: 1 }, { strength: 2, ability: { type: "trophies", amount: 1 } }), "Tomoe Gozen"), duel: { amount: 1 } },
  legend("avalon", w(72, "Arthur", "steady", 4, 3, [F, L, R], "May never have existed. Please don't tell him.", { type: "roundTable", amount: 1 }), "King Arthur"),
  legend("sea", w(73, "Blackbeard", "steady", 4, 5, [F, L, R], "Lit fuses in his own beard so you'd know he meant it.", { type: "plunder" })),
];

/** Warriors who only turn up because someone brought them. Never dealt, and not in the gallery. */
const FOLLOWERS: readonly Warrior[] = [
  { ...w(0, "Legionary", "steady", 1, 1, [F], "Goes where Caesar goes."), lookalike: "centurion" },
];

/** The legendary warriors. Each side leads with one, and the rest sit the match out. */
export const HEROES: readonly string[] = WARRIORS.filter((x) => x.legendary).map((x) => x.id);

const byId = new Map([...WARRIORS, ...FOLLOWERS].map((x) => [x.id, x]));

export function warrior(id: string): Warrior {
  const found = byId.get(id);
  if (!found) throw new Error(`Unknown warrior: ${id}`);
  return found;
}

/** The warrior as they fight on this ground. Weather mode swaps in their weather numbers, if they have any. */
export function onGround(id: string, ground: Ground): Warrior {
  const found = warrior(id);
  return ground !== "fair" && found.weather ? { ...found, strength: found.weather.strength, ability: found.weather.ability } : found;
}

export const findWarrior = (id: string) => byId.get(id);

/** Everything a warrior's card says they do, small attack included. Null if they do nothing at all. */
export function skillText({ jab, ability, rooted }: Warrior): string | null {
  const stays = rooted ? "Can't be moved." : null;
  const skill = [abilityText(ability), stays].filter(Boolean).join(" ") || null;
  if (!jab) return skill;
  const where = jab.at[0]![1] === 2 && jab.at[0]![0] === 0 ? (jab.at.length === 2 ? "to rivals two and three spaces ahead" : "to a rival two spaces ahead") : jab.at.length === 3 ? (jab.at[0]![1] === 0 ? "to rivals straight ahead, left and right" : jab.at[0]![1] === 2 ? "to rivals two spaces ahead, on three roads" : "to rivals in all three spaces in front") : jab.at[0]![1] === 0 ? "to rivals either side" : "to a rival straight ahead";
  return [`When played, does ${jab.amount} damage ${where}.`, skill?.replace(/^When played, /, "Also ")].filter(Boolean).join(" ");
}

/** What to say about someone with no skill at all. */
export const plainText = (w: Warrior) => (w.strength > 1 ? "No special skill, just strength." : "No special skill, just a long reach for 1 coin.");

/** What someone who keeps attacking does, which goes beside a pair of crossed swords. */
export const duelText = ({ duel }: Warrior): string | null =>
  !duel ? null : duel.diagonal ? `Each turn, hits the weakest rival on any diagonal for ${duel.amount}.` : duel.all ? `Each turn, hits rivals straight ahead, left and right for ${duel.amount}.`
    : `Each turn, hits ${duel.far ? "the first rival up the road" : "the rival straight ahead"} for ${duel.amount}${duel.turns ? ", or the weaker one beside him if nobody's there" : ""}.`;

/** What a surgeon has up his sleeve once he's on the field. */
export const rescueText = ({ ability }: Warrior): string | null =>
  ability?.type === "heal" ? "The first of them who'd be defeated survives with 1 strength." : null;

/** The seal on a warrior's card. What they're best known for comes first, so a small attack only shows if there's nothing else. */
export const roleOf = (c: Warrior) => abilityRole(c.ability) ?? (c.jab || c.duel ? "attack" : null);

/** Groups abilities for the small icon on each card. */
export function abilityRole(a: Ability | undefined): "attack" | "coin" | "guard" | null {
  switch (a?.type) {
    case "smite": case "volley": case "capture": case "rout": case "longshot": case "encircle": case "ransom": case "barrage":
    case "conquer": case "march": case "charm": case "challenge":
    case "snipe": case "sap": case "finish": case "trample": case "slay":
    case "topple": case "drill": case "joust": case "riposte": case "lastStand": case "broadside": case "swoop": return "attack";
    case "guard": case "unshakeable": case "fortress": case "bridge": case "heal": case "immortal": case "mend": case "undying": return "guard";
    case "coin": case "spoils": case "raid": case "income": case "discount": case "prospect": case "plunder": return "coin";
    default: return null;
  }
}

export const KIND_RULE: Record<Kind, { label: string; rule: string }> = {
  heavy: { label: "Heavy", rule: "Counts for nothing in mud." },
  nimble: { label: "Nimble", rule: "Gains 2 strength in mud." },
  steady: { label: "Steady", rule: "Mud makes no difference." },
};

/** What Weather mode does to a warrior, on top of how they play in Normal. */
export function weatherText(w: Warrior): string {
  const a = w.weather ? w.weather.ability : w.ability;
  const parts: string[] = [];
  if (w.weather && w.weather.strength !== w.strength) parts.push(`Starts on ${w.weather.strength} strength.`);
  if (w.mudproof) parts.push("Keeps their strength in mud.");
  else if (a?.type === "income") parts.push("Counts for nothing in mud, and earns nothing there.");
  else if (a?.type === "guard") parts.push("Counts for nothing in mud, and protects nobody there.");
  else if (w.duel && w.kind === "heavy") parts.push("Counts for nothing in mud, and stops attacking.");
  else parts.push(KIND_RULE[w.kind].rule);
  if (a?.type === "alone" && w.ability?.type === "alone" && a.amount !== w.ability.amount) parts.push(`Only gains ${a.amount} for being alone.`);
  if (a && w.ability && a.type !== w.ability.type) parts.push(abilityText(a)!.replace(/\.$/, " instead."));
  return parts.join(" ");
}

export function abilityText(a: Ability | undefined): string | null {
  if (!a) return null;
  switch (a.type) {
    case "rally": return `Your warriors in reach gain ${a.amount} strength.`;
    case "hinder": return `Rivals in reach lose ${a.amount} strength. Anyone held down to 0 is routed.`;
    case "guard": return "Your warriors directly left, right and behind can't be damaged, pushed or routed.";
    case "unshakeable": return "Can't be damaged, pushed or routed.";
    case "phalanx": return `Gains ${a.amount} strength for each of your warriors directly left or right.`;
    case "loyal": return `Gains ${a.amount} strength while next to your ${new Intl.ListFormat("en-GB", { type: "disjunction" }).format(a.to.map((id) => warrior(id).name))}.`;
    case "alone": return `Gains ${a.amount} strength while no other warrior of yours is on the same road.`;
    case "charge": return `Gains ${a.amount} strength if the space ahead is empty when played.`;
    case "longshot": return `When played, does ${a.near} damage to the rival straight ahead, and ${a.far} to a rival two spaces ahead.`;
    case "encircle": return `When played, does ${a.amount} damage to a rival on either diagonal ahead, or ${a.both} each if there's one on both.`;
    case "smite": return `When played, does ${a.amount} damage to the rival straight ahead.`;
    case "volley": return `When played, does ${a.amount} damage to every rival in reach.`;
    case "capture": return `When played, takes up to ${a.amount} strength from the rival straight ahead and keeps it.`;
    case "rout": return `When played, routs the rival straight ahead if they have ${a.amount} strength or less, clearing the space.`;
    case "push": return "When played, pushes the rival straight ahead back one space.";
    case "draw": return `When played, draw ${a.amount} more card.`;
    case "coin": return `When played, gain ${a.amount} coin.`;
    case "spoils": return "When played, gain 1 coin for each of your warriors in reach.";
    case "raid": return `When played, takes ${a.amount} coin from your rival.`;
    case "income": return `Brings in ${a.amount} extra coin at the start of each of your turns.`;
    case "uprising": return `Gains ${a.amount} strength for each other road with one of your warriors on it.`;
    case "banner": return `All your other warriors on the field gain ${a.amount} strength.`;
    case "defiant": return `Gains ${a.amount} strength for each rival on the same road.`;
    case "fortress": return "None of your warriors on this road, including him, can be damaged, pushed or routed.";
    case "anywhere": return "Can be played on any empty space, except your rival's back row unless it's already open to you.";
    case "ransom": return `When played, sends the rival straight ahead back to their commander's hand, and takes ${a.amount} coin as ransom.`;
    case "barrage": return `When played, does ${a.amount} damage to every rival ahead on the same road.`;
    case "conquer": return `When played, takes ${a.amount} strength from every rival in his reach and keeps it.`;
    case "march": return `When played, marches up his road until someone blocks him, doing ${a.amount} damage if it's a rival.`;
    case "legion": return `When played, brings a ${warrior(a.card).strength} strength ${warrior(a.card).name} into each empty space left and right.`;
    case "charm": return `When played, the rival straight ahead joins your side if they have ${a.limit} strength or less.`;
    case "challenge": return `When played, does ${a.amount} damage to the strongest rival anywhere on the field.`;
    case "bridge": return "While he stands, no more rivals can join his road.";
    case "snipe": return `When played, does ${a.amount} damage to the first rival up the road, however far away.`;
    case "sap": return `When played, does ${a.amount} damage to the rival straight ahead, even if they're protected.`;
    case "finish": return `When played, does ${a.amount} damage to the rival straight ahead, or ${a.hurt} if they've already lost strength.`;
    case "trample": return `When played, does ${a.amount} damage to a rival in each of the next two spaces ahead.`;
    case "facing": return `Gains ${a.amount} strength while there's a rival straight ahead.`;
    case "surrounded": return `Gains ${a.amount} strength for each rival around him.`;
    case "standard": return `Your other warriors on the same road gain ${a.amount} strength.`;
    case "heal": return "When played, your warriors in reach get back any strength they've lost.";
    case "forge": return `When played, your next warrior starts with ${a.amount} extra strength.`;
    case "immortal": return "Gets back any strength he's lost at the end of each of your turns. If he's defeated or routed, he returns to your hand.";
    case "honour": return `When played, knights your warriors in reach. Each gains ${a.amount} strength for good.`;
    case "slay": return "When played, routs the rival straight ahead, however strong they are, clearing the space.";
    case "discount": return `While he's on the field, your warriors cost ${a.amount} less coin, but never less than 1.`;
    case "freedom": return `Your warriors who cost 1 coin gain ${a.amount} strength.`;
    case "topple": return `When played, does ${a.amount} damage to the rival straight ahead, or ${a.big} if they're on ${a.from} strength or more.`;
    case "drill": return `When played, does ${a.amount} damage to the first rival up the road, plus 1 for each of your warriors directly left or right.`;
    case "joust": return `When played, does ${a.amount} damage to the first rival up the road, plus 1 for each empty space between them.`;
    case "mend": return `At the start of each of your turns, your warriors in reach get back ${a.amount} lost strength.`;
    case "spirits": return `Gains ${a.amount} strength for good each time one of your other warriors is defeated or routed.`;
    case "riposte": return `Whenever a warrior damages him, does ${a.amount} damage back to them.`;
    case "lastStand": return `If he's defeated or routed, does ${a.amount} damage to the rival straight ahead as he falls.`;
    case "undying": return `The first time he's brought down to 0, he gets back up with ${a.amount} strength.`;
    case "broadside": return `When played, does ${a.amount} damage to every rival in the row ahead, on all five roads.`;
    case "trophies": return `Gains ${a.amount} strength for good each time a rival is defeated or routed.`;
    case "roundTable": return `Your warriors directly next to him gain ${a.amount} strength, and he gains ${a.amount} for each of them.`;
    case "plunder": return "When played, takes a random card from your rival's hand and adds it to yours. Heroes can't be taken.";
    case "prospect": return "When played, gain 1 coin for each empty space in reach that your rival could deploy to.";
    case "beacon": return `Your warriors on the four diagonals around him gain ${a.amount} strength.`;
    case "swoop": return `When played, does ${a.amount} damage to the nearest rival on either diagonal ahead, however far away.`;
    case "advance": return "Each turn, moves forward a space until someone blocks the way.";
    case "turnWeather": return "When played, flips the next day's weather. In a Downpour, flips today's.";
  }
}
