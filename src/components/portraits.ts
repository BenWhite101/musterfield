/**
 * Warriors with a picture in public/warriors. Anyone not listed uses their drawing from art.tsx.
 * To add one: save a square, transparent WebP as public/warriors/<id>.webp, then add the id here.
 */
export const PORTRAITS: readonly string[] = [
  "slinger", "longbowman", "drummer", "net-fighter", "zulu-warrior", "berserker",
  "druid", "squire", "shieldmaiden", "cavalier", "hoplite", "centurion",
  "knight", "war-elephant", "peasant", "pikeman", "herald", "king",
  "landsknecht", "samurai", "crossbowman", "shinobi", "jaguar-warrior", "cannoneer",
  "steppe-archer", "quartermaster", "paymaster", "camp-cook", "viking", "privateer",
  "boudica", "hannibal", "saladin", "oda", "joan-of-arc", "lionheart", "aelfred",
  "musketeer", "man-at-arms", "bannerman", "field-surgeon", "sapper", "gladiator",
  "queen", "guan-yu", "sun-tzu", "spartacus",
  "agojie", "blacksmith", "immortal", "winged-hussar",
  "halberdier", "horse-archer", "javelin-thrower", "priest", "shaman",
  "mamluk", "janissary", "lancer", "spartan", "conquistador",
  "musashi", "el-cid", "yi-sun-sin", "tomoe", "arthur", "blackbeard",
  "genghis", "alexander", "caesar", "cleopatra", "marshal", "wallace",
  "clubman", "spear-thrower", "redcoat", "trebuchet", "cannon",
  "scout", "torchbearer", "falconer", "fencer",
];

/** Every god has a picture in public/gods. */
export const godPortrait = (id: string): string => `/gods/${id}.webp`;

export const portrait = (id: string): string | null => (PORTRAITS.includes(id) ? `/warriors/${id}.webp` : null);
