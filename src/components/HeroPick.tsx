"use client";
import { useEffect, useRef, useState } from "react";
import { god, GODS } from "@/game/gods";
import { HEROES, onGround, skillText } from "@/game/warriors";
import type { Ground, Side } from "@/game/types";
import { Unknown, WarriorArt } from "./art";
import { Details, look } from "./bits";
import { Power } from "./Favour";
import { shuffled, shuffledAfter } from "./order";
import { ANYONE, Medal, Relic } from "./Pantheon";
import { sound } from "./sound";

type Pair = Record<Side, string>;
const GOD_IDS = GODS.map((g) => g.id);
const anyOf = (ids: readonly string[]) => ids[Math.floor(Math.random() * ids.length)]!;

/** Brings whoever is already picked into view when a list opens, such as last match's hero. */
const showPicked = (list: HTMLUListElement | null) => {
  const picked = list?.querySelector<HTMLElement>('[aria-pressed="true"]');
  if (list && picked) list.scrollTop = picked.offsetTop - list.offsetTop - 12;
  if (list) hint(list);
};
/** An arrow shows under a list while there's more of it below. */
const hint = (list: HTMLElement) => { list.toggleAttribute("data-more", list.scrollHeight - list.clientHeight - list.scrollTop > 40); };

/** Opens over the setup screen: pick a hero (and a god, in Mythology mode), meet the one you're up against, then begin. */
export function HeroPick({ rival, ground, last, gods, quest, onStart, onClose }: {
  rival: string;
  ground: Ground;
  /** Who you led with last time, already picked so a rematch is quick. */
  last: string | undefined;
  /** Whether to pick a god as well. */
  gods: boolean;
  /** For a conquest, where you only pick your own hero: what they'd bring, who has already managed it, and who is sitting this one out. */
  quest?: { army: (id: string) => string; crowned: readonly string[]; resting: string | null };
  onStart: (heroes: Pair, patrons?: Pair) => void;
  onClose: () => void;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const [pick, setPick] = useState<string | null>(last ?? null); // null is "surprise me"
  // A new order each time this opens, so nobody is stuck at the bottom. It stays put until you close it.
  const [heroOrder] = useState(() => shuffledAfter(last, HEROES.filter((id) => id !== quest?.resting)));
  const [godOrder] = useState(() => shuffled(GODS));
  const [praying, setPraying] = useState(false); // on to choosing a god
  const [patron, setPatron] = useState<string | null>(null);
  const [heroes, setHeroes] = useState<Pair | null>(null);
  const [patrons, setPatrons] = useState<Pair>();

  // showModal keeps focus inside, and lets Escape or the phone's back button close it.
  useEffect(() => {
    box.current?.showModal();
    showPicked(box.current?.querySelector("ul") ?? null); // nothing has a size until it's open
  }, []);

  const choose = (id: string | null) => { setPick(id); sound("pick"); };
  const chooseGod = (id: string | null) => { setPatron(id); sound("pick"); };
  const pray = () => { setPraying(true); box.current?.scrollTo(0, 0); sound("favour"); };
  const reveal = () => {
    if (gods) {
      const mine = patron ?? anyOf(GOD_IDS);
      setPatrons({ you: mine, rival: anyOf(GOD_IDS.filter((id) => id !== mine)) });
    }
    const you = pick ?? anyOf(heroOrder);
    if (quest) return onStart({ you, rival: "" });
    setHeroes({ you, rival: anyOf(HEROES.filter((id) => id !== you)) });
    box.current?.scrollTo(0, 0);
    sound("clash", 0.3);
  };

  return (
    <dialog ref={box} className={`pick ${heroes ? "" : "browse"} ${gods && (praying || heroes) ? "divine" : ""}`} aria-labelledby="pick-title" onClose={onClose}
      onClick={(e) => { if (e.target === box.current) box.current.close(); }}>
      {heroes ? (
        <div className="inside">
          <h2 id="pick-title">{onGround(heroes.you, ground).name} against {onGround(heroes.rival, ground).name}</h2>
          <div className="versus">
            {(["you", "rival"] as const).map((side) => {
              const hero = onGround(heroes[side], ground);
              return (
                <section key={side} className={side}>
                  <h3>{side === "you" ? "You" : rival}</h3>
                  <div className={`stage ${look(hero)}`}><WarriorArt id={hero.id} /></div>
                  <p><b>{hero.full ?? hero.name}</b> {skillText(hero)}</p>
                  {patrons && <div className="with"><Medal id={patrons[side]} /><p><b>{god(patrons[side]).name}</b> {god(patrons[side]).text}</p></div>}
                </section>
              );
            })}
          </div>
          <button className="btn main" autoFocus onClick={() => onStart(heroes, patrons)}>Begin the match</button>
        </div>
      ) : praying ? (
        <div className="inside" key="gods">
          <header>
            <h2 id="pick-title">Choose your god</h2>
            <button className="btn small" onClick={() => setPraying(false)}>Back</button>
          </header>
          <p>You can call on them once, for free. The gods offer you two more to choose from every four turns.</p>
          <ul className="heroes temple" ref={showPicked} onScroll={(e) => hint(e.currentTarget)}>
            {[ANYONE, ...godOrder].map((g) => (
              <li key={g.id}>
                <button aria-pressed={(patron ?? "") === g.id} aria-label={g.name} onClick={() => chooseGod(g.id || null)}><Relic god={g} /></button>
              </li>
            ))}
          </ul>
          <div className="about" aria-live="polite">
            {patron ? <Power id={patron} /> : <div><h3>Surprise me</h3><p>Whoever answers first.</p></div>}
          </div>
          <button className="btn main" onClick={reveal}>{patron ? `March with ${god(patron).name}` : "March with a surprise"}</button>
        </div>
      ) : (
        <div className="inside" key="heroes">
          <header>
            <h2 id="pick-title">Choose your hero</h2>
            <button className="btn small" onClick={() => box.current?.close()}>Back</button>
          </header>
          <p aria-live="polite">{!quest ? `They'll be in your opening hand. ${rival} brings one too.`
            : pick ? <><b>Their army:</b> {quest.army(pick)}</>
            : `They'll lead you through all five battles, with an army of their own.${quest.resting ? ` ${onGround(quest.resting, ground).name} is resting after the last one.` : ""}`}</p>
          <ul className="heroes" ref={showPicked} onScroll={(e) => hint(e.currentTarget)}>
            <li>
              <button className="steady legendary" aria-pressed={pick === null} onClick={() => choose(null)}>
                <svg className="art" viewBox="-8 -10 118 116" aria-hidden="true"><Unknown /></svg>
                <b>Surprise me</b>
              </button>
            </li>
            {heroOrder.map((id) => (
              <li key={id}>
                <button className={look(onGround(id, ground))} aria-pressed={pick === id} onClick={() => choose(id)}>
                  <WarriorArt id={id} />
                  <b>{onGround(id, ground).name}</b>
                  {quest?.crowned.includes(id) && <svg className="crowned" viewBox="0 0 24 24" role="img" aria-label="Has finished a conquest"><circle cx="12" cy="12" r="11" /><path d="M5.500 16.500L4.500 8L9 11.500L12 6L15 11.500L19.500 8L18.500 16.500Z" /></svg>}
                </button>
              </li>
            ))}
          </ul>
          <div className="about" aria-live="polite">
            {pick ? <Details id={pick} ground={ground} /> : <div><h3>Surprise me</h3><p>Leads your army with a hero picked at random.</p></div>}
          </div>
          <button className="btn main" onClick={gods ? pray : reveal}>{gods ? "Next, choose a god" : quest ? `Set out with ${pick ? onGround(pick, ground).name : "a surprise"}` : pick ? `March with ${onGround(pick, ground).name}` : "March with a surprise"}</button>
        </div>
      )}
    </dialog>
  );
}
