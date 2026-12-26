/**
 * The gods of Mythology mode. They are power cards: each is used once and never stands on the board.
 * This file is who they are and how they look. What they do is in powers.ts, so keep `text` true to it.
 */
export type Element = "storm" | "sun" | "wind" | "fire" | "wild" | "war" | "death" | "wisdom";

export interface God {
  id: string;
  name: string;
  pantheon: "Greek" | "Norse" | "Egyptian" | "Celtic" | "Slavic" | "Roman" | "Japanese" | "Chinese" | "Aztec";
  element: Element;
  /** What the power is called. */
  power: string;
  text: string;
  lore: string;
  /** Deep, middle and bright: the colours of the scene behind them. */
  colours: readonly [string, string, string];
}

export const GODS: readonly God[] = [
  { id: "zeus", name: "Zeus", pantheon: "Greek", element: "storm", power: "Thunderbolt", text: "Choose a road. Every rival on it takes 2 damage, or 3 if there are three or more of them.", lore: "Has never once been told to keep the noise down.", colours: ["#1b2a6b", "#4a6fd8", "#ffe27a"] },
  { id: "odin", name: "Odin", pantheon: "Norse", element: "wisdom", power: "Thought and Memory", text: "Draw 2 cards and look at your rival's hand.", lore: "Paid an eye for the truth, and has two ravens to check it.", colours: ["#101c3f", "#33538f", "#a9d2ff"] },
  { id: "ra", name: "Ra", pantheon: "Egyptian", element: "sun", power: "Piercing Sun", text: "Choose a road. Every rival on it takes 1 damage, even if they're protected, and your warriors there get back any lost strength.", lore: "Up at dawn every day since the first one.", colours: ["#7a2a0c", "#e07a1b", "#ffd84a"] },
  { id: "athena", name: "Athena", pantheon: "Greek", element: "wisdom", power: "Aegis", text: "Choose one of your warriors. They gain 2 strength and those beside them gain 1. Until your next turn, nothing can hurt or move them.", lore: "Already knows how this ends. Is being polite about it.", colours: ["#123a4a", "#2f8a94", "#ffe9a8"] },
  { id: "thor", name: "Thor", pantheon: "Norse", element: "storm", power: "Hammerfall", text: "Choose a rival. They take 3 damage and are knocked back a space, or take 4 if there's no room.", lore: "Owns one tool. Every problem is a nail.", colours: ["#1c2436", "#4d6a8c", "#bfe6ff"] },
  { id: "anubis", name: "Anubis", pantheon: "Egyptian", element: "death", power: "Weighing of Hearts", text: "Routs your rival's two weakest warriors, if they have 2 strength or less.", lore: "Nothing personal. The scales are very accurate.", colours: ["#140f26", "#4b3a86", "#e9c65a"] },
  { id: "morrigan", name: "Morrigan", pantheon: "Celtic", element: "death", power: "Curse of Crows", text: "Curse a road for the rest of the match. Every rival there loses 1 strength, and so does any who arrives later.", lore: "If you can hear the crows, she has already decided.", colours: ["#1d0f24", "#6a2a5e", "#d9a4ff"] },
  { id: "brigid", name: "Brigid", pantheon: "Celtic", element: "fire", power: "Hearth and Forge", text: "All your warriors get back any lost strength, and the next one you play starts with 2 extra.", lore: "Keeps the fire in. Keeps everyone else in one piece.", colours: ["#5a1408", "#d9541e", "#ffd15c"] },
  { id: "perun", name: "Perun", pantheon: "Slavic", element: "storm", power: "Oak Splitter", text: "Choose a rival. They take 3 damage, protected or not, or 5 if they're a heavy warrior.", lore: "Armour is just a louder place to be hit by lightning.", colours: ["#14301f", "#3f7d4c", "#e6ff9a"] },
  { id: "veles", name: "Veles", pantheon: "Slavic", element: "wild", power: "Shapeshifter's Bargain", text: "Swap any two warriors on the field, then steal 1 coin from your rival.", lore: "You did shake hands on it.", colours: ["#1a2412", "#4d6b2c", "#c9e27a"] },
  { id: "mars", name: "Mars", pantheon: "Roman", element: "war", power: "Vanguard", text: "Choose a road. Your warriors on it gain 1 strength, then move up a space wherever there's room.", lore: "Considers standing still a form of losing.", colours: ["#3d0a10", "#b0232c", "#ffb24a"] },
  { id: "amaterasu", name: "Amaterasu", pantheon: "Japanese", element: "sun", power: "Sacred Mirror", text: "Choose a road. Your warriors on it get back any lost strength, then gain 1 more for good.", lore: "Once hid in a cave. Everyone agreed never again.", colours: ["#8a2f3c", "#f0908a", "#fff0b8"] },
  { id: "susanoo", name: "Susanoo", pantheon: "Japanese", element: "wind", power: "Tempest Blade", text: "Choose a road. Every rival on it takes 1 damage and is blown to a random empty space on another road.", lore: "Even he doesn't know where you'll land.", colours: ["#0f2440", "#2c6f9c", "#c6f1ff"] },
  { id: "sun-wukong", name: "Sun Wukong", pantheon: "Chinese", element: "wind", power: "Cloud Somersault", text: "Your next warrior costs 1 less, can go on any empty space except your rival's back row, and does their skill twice.", lore: "Asked to behave for five hundred years. Managed none.", colours: ["#6a1a1f", "#e0862e", "#ffe9a0"] },
  { id: "quetzalcoatl", name: "Quetzalcoatl", pantheon: "Aztec", element: "wind", power: "Feathered Serpent", text: "Choose a row. Every rival on it takes 1 damage and is swept one road left or right, whichever you pick.", lore: "Part bird, part snake, entirely above you.", colours: ["#06372f", "#1a9a72", "#d8ff8a"] },
  { id: "huitzilopochtli", name: "Huitzilopochtli", pantheon: "Aztec", element: "sun", power: "Rising War Sun", text: "Choose one of your warriors. They gain 1 strength now, and 1 more at the start of each of your next three turns.", lore: "The longer the battle, the better his mood.", colours: ["#0b2f52", "#14909e", "#ffc23d"] },
  { id: "hades", name: "Hades", pantheon: "Greek", element: "death", power: "Return Journey", text: "The last warrior you lost comes back to your hand, and brings 2 coin for the journey.", lore: "Runs the only kingdom nobody leaves. Makes an exception now and then.", colours: ["#0c1224", "#33506e", "#7ff0d6"] },
  { id: "loki", name: "Loki", pantheon: "Norse", element: "fire", power: "Borrowed Thunder", text: "Copies the last god anyone called on, and does exactly what they did.", lore: "He can prove it wasn't him, which is how you know it was.", colours: ["#2a0d12", "#a8361f", "#ffc04d"] },
  { id: "set", name: "Set", pantheon: "Egyptian", element: "war", power: "Brother Against Brother", text: "Choose a rival. They turn on their own side, doing 2 damage to every warrior next to them.", lore: "Hasn't been invited to a family dinner in some time.", colours: ["#33101f", "#8f2f4a", "#ffc58a"] },
  { id: "shennong", name: "Shennong", pantheon: "Chinese", element: "wild", power: "Hundred Herbs", text: "Choose one of your warriors. They get back any lost strength, and if their skill happens when they're played, it happens again.", lore: "Tasted a hundred herbs to find out which ones you shouldn't.", colours: ["#33260c", "#a87a24", "#fbf3a6"] },
];

export const god = (id: string): God => GODS.find((g) => g.id === id)!;

export const ELEMENT_NAME: Record<Element, string> = {
  storm: "Storm", sun: "Sun", wind: "Wind", fire: "Fire", wild: "Wild", war: "War", death: "Death", wisdom: "Wisdom",
};
