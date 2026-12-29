import type { Homeland } from "./types";

/** Pictures only standard warriors stand in front of. They borrow a hero's homeland where that's the better fit. */
type Era = "ancient" | "ruins" | "north" | "keep" | "kingdom" | "harbour" | "coast" | "farmland" | "desert" | "jungle" | "savanna";

/** Set to false to go back to the plain patterned cards. Heroes keep their scenes either way. */
export const ERA_SCENES = true;

const WHO: Partial<Record<Era | Homeland, readonly string[]>> = {
  ancient: ["slinger", "druid", "clubman", "spear-thrower"],
  ruins: ["hoplite", "spartan", "centurion", "gladiator", "net-fighter", "javelin-thrower"],
  desert: ["immortal", "war-elephant", "mamluk"],
  north: ["viking", "berserker", "shieldmaiden", "shaman"],
  keep: ["knight", "squire", "crossbowman", "man-at-arms", "blacksmith", "bannerman", "trebuchet", "torchbearer"],
  kingdom: ["king", "queen", "herald", "longbowman", "pikeman", "halberdier", "lancer", "priest", "falconer"],
  harbour: ["landsknecht", "conquistador", "sapper", "winged-hussar", "paymaster", "quartermaster", "cannon"],
  farmland: ["peasant", "cavalier", "musketeer", "drummer", "field-surgeon", "camp-cook", "redcoat"],
  coast: ["privateer", "cannoneer"],
  jungle: ["jaguar-warrior"],
  savanna: ["zulu-warrior", "agojie"],
  // Better matched by somewhere a hero comes from.
  japan: ["samurai", "shinobi"],
  steppe: ["steppe-archer", "horse-archer", "scout"],
  spain: ["fencer"],
  palace: ["janissary"],
};

const ERAS = new Map(Object.entries(WHO).flatMap(([scene, ids]) => ids.map((id) => [id, scene] as const)));

/** The scene behind a standard warrior, or undefined if they have none and keep their pattern. */
export const eraOf = (id: string): string | undefined => (ERA_SCENES ? ERAS.get(id) : undefined);
