"use client";
import { FAVOUR_TURNS } from "@/game/engine";
import { god } from "@/game/gods";
import { godTargets } from "@/game/powers";
import { warrior } from "@/game/warriors";
import type { GameState } from "@/game/types";
import { colours, Medal, Relic } from "./Pantheon";

/** What each god needs from you before they'll act. The confirm button says this until it's done. */
const ASK: Record<string, string> = {
  zeus: "Tap a road", ra: "Tap a road", morrigan: "Tap a road", mars: "Tap a road", amaterasu: "Tap a road", susanoo: "Tap a road",
  quetzalcoatl: "Tap a row", athena: "Tap one of your warriors", huitzilopochtli: "Tap one of your warriors",
  thor: "Tap a rival", perun: "Tap a rival", set: "Tap a rival", veles: "Tap two warriors", shennong: "Tap one of your warriors",
};
/** `id` is whose power it is, which for Loki is whoever he's copying. */
export const ask = (id: string | null, any: boolean, half: boolean) => (!id ? "No god to copy yet" : !any && id === "hades" ? "You haven't lost anyone yet" : !any ? "Nobody to use this on yet" : half ? "Tap who they swap with" : ASK[id] ?? "");

/** Who your rival has with them, beside their score. */
export function RivalGod({ game, rival, reading, onRead }: { game: GameState; rival: string; reading: string | null; onRead: (id: string) => void }) {
  const id = game.gods!.held.rival;
  if (!id) return <span className="medal empty" role="img" aria-label={`${rival} has no god right now`} />;
  return <button className="theirs" aria-pressed={reading === id} aria-label={`${rival}'s god is ${god(id).name}`} onClick={() => onRead(id)}><Medal id={id} /></button>;
}

/** How long until the gods offer again. Sits under your coin. */
export function Countdown({ ply }: { ply: number }) {
  const round = Math.floor((ply % (FAVOUR_TURNS * 2)) / 2);
  const left = FAVOUR_TURNS - round;
  return (
    <span className="countdown" role="img" aria-label={left === 1 ? "The next favour is next turn" : `The next favour is in ${left} turns`}>
      <span className="pips">{Array.from({ length: FAVOUR_TURNS }, (_, i) => <i key={i} className={i < round ? "lit" : ""} />)}</span>
      {left === 1 ? "Favour next" : `Favour in ${left}`}
    </span>
  );
}

/** Your god, beside your hand. Once used they fade, and hold the place for the next one. */
export function Patron({ game, up, yours, handlers, onRead }: { game: GameState; up: boolean; yours: boolean; handlers: object; onRead: (id: string) => void }) {
  const { held, spent } = game.gods!;
  const id = held.you ?? spent.you.at(-1);
  if (!id) return null;
  const used = !held.you;
  const idle = used || !yours || !godTargets(game, "you", id).length;
  return (
    <button className={`patron ${up ? "up" : ""} ${idle ? "idle" : ""} ${used ? "used" : ""}`} aria-pressed={up} aria-label={used ? `${god(id).name}, already used` : `Your god, ${god(id).name}: ${god(id).power}`} {...handlers} onClick={() => onRead(id)}>
      <Relic key={id} god={god(id)} awake={!idle} />
      {used && <em>Used</em>}
    </button>
  );
}

/** Takes the place of your hand while the gods wait for an answer, so you can choose with the field in view. */
export function Offers({ game, picked, onRead, onChoose }: { game: GameState; picked: string | null; onRead: (id: string) => void; onChoose: (id: string) => void }) {
  const { offers, held } = game.gods!;
  const mine = held.you;
  const all = [...offers.you, ...(mine ? [mine] : [])];
  const choice = picked && all.includes(picked) ? picked : null;
  return (
    <>
      <ul className="offers" aria-label="The gods' offer">
        {all.map((id) => (
          <li key={id} style={colours(god(id))}>
            <button aria-pressed={choice === id} aria-label={`${god(id).name}: ${god(id).power}${id === mine ? ", the god you have now" : ""}`} onClick={() => onRead(id)}>
              <Relic god={god(id)} awake />
              {id === mine && <em>Yours</em>}
            </button>
          </li>
        ))}
      </ul>
      <div className="actions">
        <button className="btn main" disabled={!choice} onClick={() => choice && onChoose(choice)}>
          {!choice ? "Tap a god to read about them" : choice === mine ? `Keep ${god(choice).name}` : `Choose ${god(choice).name}`}
        </button>
      </div>
    </>
  );
}

/** What a god does, for the panel under the field. */
export function Power({ id, note, copying, back }: { id: string; note?: string; /** In a match, who Loki would copy right now. */ copying?: string | null; /** Who Hades would bring you, if he's yours. */ back?: string | null }) {
  const g = god(id);
  return (
    <>
      <Medal id={id} />
      <div>
        <h3>{g.name} <small>{g.power}</small></h3>
        <p>{note ? <b>{note}</b> : id === "loki" && copying ? <><b>He'd copy {god(copying).name}.</b> {god(copying).text}</> : g.text}{id === "loki" && copying === null && <b> Nobody has called on one yet.</b>}{id === "hades" && back !== undefined && <b>{back ? ` That's your ${warrior(back).name}.` : " You haven't lost anyone yet."}</b>}</p>
      </div>
    </>
  );
}

