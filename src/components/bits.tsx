import { eraOf } from "@/game/eras";
import type { ReactNode } from "react";
import { duelText, KIND_RULE, abilityRole, onGround, rescueText, roleOf, skillText, warrior } from "@/game/warriors";
import type { StrengthReport } from "@/game/engine";
import type { Warrior, Kind, Ground } from "@/game/types";
import { WarriorArt } from "./art";

/** Small map of where a warrior can reach. The filled square is the warrior. */
export function ReachMap({ reach }: { reach: Warrior["reach"] }) {
  const squares: ReactNode[] = [];
  for (let y = 2; y >= -1; y--)
    for (let x = -1; x <= 1; x++) {
      const self = x === 0 && y === 0;
      const lit = reach.some(([a, f]) => a === x && f === y);
      squares.push(<i key={`${x},${y}`} className={self ? "self" : lit ? "lit" : ""} />);
    }
  return <span className="reach" role="img" aria-label={reachWords(reach)}>{squares}</span>;
}

export function reachWords(reach: Warrior["reach"]) {
  if (reach.length === 11) return "Reaches everywhere from one space behind to two ahead, on three roads";
  if (reach.length === 8) return "Reaches all eight spaces around";
  const names: Record<string, string> = {
    "0,1": "ahead", "0,2": "two ahead", "-1,0": "left", "1,0": "right",
    "0,-1": "behind", "-1,1": "ahead left", "1,1": "ahead right", "-1,-1": "behind left", "1,-1": "behind right",
  };
  return `Reaches ${new Intl.ListFormat("en-GB").format(reach.map(([a, f]) => names[`${a},${f}`]!))}`;
}

/** Class names for a warrior's colours. The kind sets the colour. Heroes stand in their homeland, and everyone else in the time and place they come from. */
export const look = (c: Warrior) => {
  if (c.legendary) return `${c.kind} legendary home-${c.home}`;
  const era = eraOf(c.id);
  return era ? `${c.kind} era home-${era}` : c.kind;
};

/** The card in your hand: badges down a rail on the left, so the picture gets the rest. */
/** What changes on a card in hand: strength a smith has waiting, and what it costs right now. */
export interface Deal { extra?: number; price?: number }

export function CardFace({ id, ground, extra = 0, price }: { id: string; ground: Ground } & Deal) {
  const c = onGround(id, ground);
  return (
    <span className={`face ${look(c)}`}>
      <WarriorArt id={id} />
      <Badges warrior={c} extra={extra} price={price ?? c.cost} />
      {c.duel && <Swords />}
      {rescueText(c) && <Heart />}
      <span className={`name ${c.name.length > 12 ? "longest" : c.name.length > 9 ? "long" : ""}`}>{c.name}</span>
    </span>
  );
}

/** Strength on a shield, cost on a coin, and a seal for what kind of skill they have. */
function Badges({ warrior: c, extra, price }: { warrior: Warrior; extra: number; price: number }) {
  const { strength, cost } = c;
  const role = roleOf(c);
  return (
    <span className="badges">
      <span className={`strength ${extra ? "forged" : ""}`} role="img" aria-label={`${strength + extra} strength`}>{strength + extra}</span>
      <span className={`cost ${price < cost ? "cheaper" : ""}`} role="img" aria-label={`Costs ${price} coin`}>{price}</span>
      <Role role={role} />
    </span>
  );
}

const ROLE_NAME = { attack: "Attacks", guard: "Protects", coin: "Earns or steals coin" };

export function Role({ role }: { role: ReturnType<typeof abilityRole> }) {
  if (!role) return null;
  return (
    <svg className={`role ${role}`} viewBox="0 0 24 24" role="img" aria-label={ROLE_NAME[role]}>
      <circle cx="12" cy="12" r="10.800" />
      {role === "guard"
        ? <path className="solid" d="M12 5L18 7V12Q18 16.500 12 19Q6 16.500 6 12V7Z" />
        : role === "attack"
        ? <path d="M7 7L16 16M17 7L8 16M14 17.500L17.500 14M10 17.500L6.500 14" />
        : <path d="M12 6.500V17.500M6.500 12H17.500" />}
    </svg>
  );
}

export const Money = () => (
  <svg className="money" viewBox="0 0 12 12" aria-hidden="true"><path fillRule="evenodd" d="M6 0a6 6 0 1 1 0 12A6 6 0 0 1 6 0ZM6 3L9 6L6 9L3 6Z" /></svg>
);

/** Says in words how a warrior on the board got its number. */
function why(c: Warrior, report: StrengthReport, rival: string): string {
  if (report.bogged) return "Bogged down. Heavy warriors count for nothing in mud.";
  if (!report.reasons.length) return `${c.strength} strength, and nothing is changing it.`;
  const parts = report.reasons.map(({ from, amount }) => {
    const n = amount > 0 ? `plus ${amount}` : `minus ${-amount}`;
    if (from === "weather") return `${n} for being in mud`;
    if (from === "hurt") return `${n} from an attack`;
    if (from === "captured") return `${n} captured from a rival`;
    if (from === "charge") return `${n} from the charge`;
    if (from === "uprising") return `${n} from your other roads rising up`;
    if (from === "forged") return `${n} from the forge`;
    if (from === "blessed") return `${n} from a god's blessing`;
    if (from === "spirits") return `${n} from the spirits of the fallen`;
    if (from === "trophies") return `${n} for rivals who have fallen`;
    if (from === "table") return `${n} for warriors at his Round Table`;
    if (from === "cursed") return `${n} from the Morrigan's curse`;
    if (from === "honoured") return `${n} from being knighted by the Queen`;
    if (from === "facing") return `${n} for facing a rival`;
    if (from === "surrounded") return `${n} for rivals close by`;
    if (from === "defiant") return `${n} for facing rivals on this road`;
    if (from === "alone") return `${n} for holding the road alone`;
    return `${n} from ${from.side === "you" ? "your" : `${rival}'s`} ${warrior(from.card).name}`;
  });
  const floor = report.strength === 0 ? " Strength can't go below 0." : "";
  return `Starts at ${c.strength}, ${parts.join(", ")}.${floor}`;
}

/** A warrior on the board: what it's giving, and why. */
export function Explain({ id, ground, report, rival, note, spent }: { id: string; ground: Ground; report: StrengthReport; rival: string; note?: string; spent?: boolean }) {
  const c = onGround(id, ground);
  return (
    <>
      <ReachMap reach={c.reach} />
      <div>
        <h3>{c.full ?? c.name} <small>giving {report.strength} strength</small></h3>
        <p><b>{why(c, report, rival)}{note && ` ${note}`}</b> {skillText(c)} <KeepsAt warrior={c} spent={spent} /></p>
      </div>
    </>
  );
}

/** Shown beside a number on the board when something is changing it. */
export function Mark({ report }: { report: StrengthReport }) {
  const net = report.reasons.reduce((sum, r) => sum + r.amount, 0);
  const d = report.bogged ? "M0 4q2.500-4 5 0t5 0M0 9q2.500-4 5 0t5 0" : net > 0 ? "M1 8L5 2L9 8Z" : net < 0 ? "M1 3L5 9L9 3Z" : null;
  return d && <svg className={`mark ${report.bogged ? "wave" : ""}`} viewBox="0 0 10 11" aria-hidden="true"><path d={d} /></svg>;
}

export function Details({ id, ground, extra = 0, price }: { id: string; ground: Ground } & Deal) {
  const c = onGround(id, ground);
  // Normal play first, then what the weather adds.
  const rule = ground === "fair" ? null : c.mudproof ? "Keeps their strength in mud." : KIND_RULE[c.kind].rule;
  const skill = skillText(c) ?? (rule || c.duel ? null : "No special skill, just strength.");
  return (
    <>
      <ReachMap reach={c.reach} />
      <div>
        <h3>{c.full ?? c.name} <small>{c.legendary && <b className="rank">Legendary</b>} {c.strength + extra} strength, costs {price ?? c.cost} coin</small></h3>
        <p>{extra > 0 && <b>Plus {extra} from the forge. </b>}{skill} <KeepsAt warrior={c} /> {ground !== "fair" && <><b>{KIND_RULE[c.kind].label}.</b> {rule}</>}</p>
      </div>
    </>
  );
}

/** Crossed swords, for anyone who attacks every turn. */
export const Swords = () => (
  <svg className="swords" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.800" /><path d="M6.500 6.500L16 16M17.500 6.500L8 16M14 17.800L17.800 14M10 17.800L6.200 14" /></svg>
);

/** A heart, for a surgeon who can still save someone. */
export const Heart = () => (
  <svg className="swords heart" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.800" /><path d="M12 18.200L6.700 12.900A3.300 3.300 0 0 1 12 8.900A3.300 3.300 0 0 1 17.300 12.900Z" /></svg>
);

/** What they do every turn, or are ready to do, in words. `spent` is for a surgeon who has already saved someone. */
export function KeepsAt({ warrior: c, spent }: { warrior: Warrior; spent?: boolean }) {
  const says = duelText(c) ?? (spent ? "He has already saved someone." : rescueText(c));
  return says && <span className="keeps">{c.duel ? <Swords /> : !spent && <Heart />}{says}</span>;
}

export const KINDS: readonly Kind[] = ["heavy", "nimble", "steady"];
