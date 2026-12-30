"use client";
import { useState, type ReactNode } from "react";
import { armyOf, LEVELS, stopOf, twistText, type Campaign, type Stop } from "@/game/conquest";
import { warrior } from "@/game/warriors";
import { WarriorArt } from "./art";
import { CardFace, Details, look } from "./bits";
import { Fireworks } from "./Fireworks";
import { Medal } from "./Pantheon";
import { Sheet } from "./Sheet";
import { sound, SoundButton } from "./sound";
import type { MatchAction } from "./useMatch";

/** Where each stop sits on the map, as percentages. The road climbs from the bottom to the top. */
const SPOTS = [[24, 88], [74, 69.5], [25, 50.5], [74, 31.5], [27, 12.5]] as const;
/** The road from one stop to the next, leaving and arriving straight up and down. */
const road = (i: number) => {
  const [x0, y0] = SPOTS[i]!, [x1, y1] = SPOTS[i + 1]!;
  return `M${x0} ${y0}C${x0} ${(y0 + y1) / 2 - 4} ${x1} ${(y0 + y1) / 2 + 4} ${x1} ${y1}`;
};

export function Conquest({ campaign: c, dispatch }: { campaign: Campaign; dispatch: (a: MatchAction) => void }) {
  const [army, setArmy] = useState(false);
  const done = c.phase === "won" || c.phase === "lost";
  return (
    <main className={`conquest on-${c.phase}`}>
      <header>
        <button className="btn small" onClick={() => dispatch({ type: "GO", screen: "menu" })}>Menu</button>
        <h1>{c.phase === "recruit" ? "New recruit" : "Conquest"}</h1>
        {!done && <Chances left={c.chances} of={LEVELS[c.difficulty].chances} />}
        <SoundButton />
      </header>
      {c.phase === "recruit" ? <Recruit campaign={c} onRecruit={(card) => dispatch({ type: "RECRUIT", card })} />
        : done ? <Ending campaign={c} onAgain={() => dispatch({ type: "GIVE_UP" })} />
        : <Trail campaign={c} onArmy={() => setArmy(true)} onMarch={() => { sound("horn"); dispatch({ type: "MARCH", seed: Math.floor(Math.random() * 2 ** 31) }); }} />}
      {army && <Army campaign={c} onClose={() => setArmy(false)} onGiveUp={() => dispatch({ type: "GIVE_UP" })} />}
    </main>
  );
}

/** A banner for each battle you can still lose. Nothing at all where there never were any. */
function Chances({ left, of }: { left: number; of: number }) {
  if (!of) return null;
  return (
    <span className="chances" role="img" aria-label={`${left} second ${left === 1 ? "chance" : "chances"} left`}>
      {Array.from({ length: of }, (_, i) => <svg key={i} viewBox="0 0 20 26" className={i < left ? "" : "spent"} aria-hidden="true"><path d="M3 2V25" /><path className="cloth" d="M3 3H18L14 8.500L18 14H3Z" /></svg>)}
    </span>
  );
}

const ICONS: Record<Exclude<Stop["twist"], "open" | "god">, ReactNode> = {
  chest: <><path className="wood" d="M4 11Q4 5 10 5H14Q20 5 20 11V19H4Z" /><path d="M4 12H20" /><path className="gold" d="M10 10.500H14V15H10Z" /></>,
  posted: <path className="stone" d="M5 20V5H8.500V8H10.500V5H13.500V8H15.500V5H19V20H14.500V15H9.500V20Z" />,
  mud: <><path className="cloud" d="M7 14Q3 14 4 10.500Q5 7.500 8.500 8.500Q10.500 4 15 6Q20.500 6.500 20 11Q20 14 17 14Z" /><path className="rain" d="M8.500 16.500L7.500 20M12.500 16.500L11.500 20M16.500 16.500L15.500 20" /></>,
};
/** What's different about a stop. */
function TwistMark({ stop }: { stop: Stop }) {
  if (stop.twist === "open") return null;
  if (stop.twist === "god") return <span className="twist"><Medal id={armyOf(stop.hero).god!} /></span>;
  return <svg className="twist" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11.500" />{ICONS[stop.twist]}</svg>;
}

const Disc = ({ hero, children }: { hero: string; children?: ReactNode }) => (
  <span className={`disc ${look(warrior(hero))}`}><i><WarriorArt id={hero} /></i>{children}</span>
);

/** The map. Tap a stop to read about it. The next one is ready to fight. */
function Trail({ campaign: c, onArmy, onMarch }: { campaign: Campaign; onArmy: () => void; onMarch: () => void }) {
  const [picked, setPicked] = useState(c.at);
  const stop = c.route[picked]!, army = armyOf(stop.hero), name = warrior(stop.hero).name;
  const twist = twistText(stop, c.difficulty);
  return (
    <>
      <div className="map-sheet">
        <Scenery at={c.at} />
        <svg className="road" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {SPOTS.slice(1).map((_, i) => <path key={i} className={i < c.at ? "walked" : ""} d={road(i)} />)}
        </svg>
        <Camps at={c.at} hero={c.hero} />
        <ol>
          {c.route.map((s, i) => {
            const [x, y] = SPOTS[i]!;
            const state = i < c.at ? "beaten" : i === c.at ? "next" : "ahead";
            return (
              <li key={s.hero} className={`${state} ${x > 50 ? "right" : "left"}`} style={{ left: `${x}%`, top: `${y}%` }}>
                <button aria-pressed={picked === i} aria-current={state === "next" ? "step" : undefined}
                  aria-label={`Stop ${i + 1}, ${warrior(s.hero).name} at ${armyOf(s.hero).place}, ${state === "beaten" ? "beaten" : state === "next" ? "your next battle" : "still to come"}`}
                  onClick={() => { setPicked(i); sound("pick"); }}>
                  <Disc hero={s.hero}>
                    {state === "beaten" ? <svg className="won" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" /><path d="M6.500 12.500L10.500 16.500L17.500 8.500" /></svg> : <TwistMark stop={s} />}
                  </Disc>
                  <span className="sign"><b>{warrior(s.hero).name}</b>{armyOf(s.hero).place}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <section className="stop-about" aria-live="polite">
        <h2>{name} <small>{LEVELS[c.difficulty].name}, stop {picked + 1} of {c.route.length}</small></h2>
        {picked < c.at
          ? <p>You won here, and the <b>{warrior(c.joined[picked]!).name}</b> joined your army.</p>
          : <><p><b>{twist.name}.</b> {twist.text}</p><p>{army.style}</p></>}
      </section>
      <div className="actions">
        <button className="btn" onClick={onArmy}>Your army</button>
        {picked === c.at
          ? <button className="btn main" onClick={onMarch}>{c.battle ? "Back to the battle" : `Fight ${name}`}</button>
          : <button className="btn main" onClick={() => setPicked(c.at)}>Next battle</button>}
      </div>
    </>
  );
}

/** Beside the road: your tent where you are, a watchtower for each battle to come, and the chest at the end. */
function Camps({ at, hero }: { at: number; hero: string }) {
  const last = SPOTS.length - 1;
  return (
    <div className="camps" aria-hidden="true">
      {SPOTS.map(([x, y], i) => i >= at && (
        <span key={i} className={`${x > 50 ? "west" : "east"} ${i === last ? "end" : ""}`} style={{ top: `${y}%` }}>
          {i === last && <i className="chest" />}
          {i === at ? <><i className="tent" /><Disc hero={hero} /></> : i < last && <i className="tower" />}
        </span>
      ))}
    </div>
  );
}

/** Hills, woods and water, drawn like an old map. A fourth number is the stop whose camp stands there until it's beaten. */
function Scenery({ at }: { at: number }) {
  const hill = "M0 20L11 2L17 11L22 5L33 20Z", pine = "M7 0L13 9H10L15 17H8.500V21H5.500V17H-1L4 9H1Z", wave = "M0 4Q4 0 8 4T16 4T24 4";
  const put = (d: string, w: number, h: number, kind: string, spots: number[][]) => spots.map(([x, y, s = 1, stop = -1], i) => stop < at && (
    <svg key={kind + i} className={kind} viewBox={`-2 -2 ${w + 4} ${h + 4}`} style={{ left: `${x}%`, top: `${y}%`, width: (w + 4) * s }}><path d={d} /></svg>
  ));
  return (
    <div className="scenery" aria-hidden="true">
      {put(hill, 33, 20, "hill", [[46, 5, 1.2], [58, 9, .9], [5, 28, 1.1, 3], [16, 31.500, .8, 3], [84, 46, 1, 2]])}
      {put(pine, 14, 21, "pine", [[88, 59, .8], [93, 61, .6], [4, 66, .9, 1], [9.500, 68, .7, 1], [90, 84, .9, 0], [85, 86.500, .7, 0]])}
      {put(wave, 24, 6, "wave", [[5, 74, 1], [12, 77, .8], [78, 92, 1], [70, 95, .8], [47, 77, .8], [3, 41, .8], [60, 58, .8]])}
      <svg className="compass" viewBox="-22 -26 44 48"><path d="M0 -16L4 -4L16 0L4 4L0 16L-4 4L-16 0L-4 -4Z" /><path className="north" d="M0 -16L4 -4L0 0L-4 -4Z" /><text y="-18">N</text></svg>
    </div>
  );
}

/** Three from the army you've just beaten, and room for one. */
function Recruit({ campaign: c, onRecruit }: { campaign: Campaign; onRecruit: (card: string) => void }) {
  const [card, setCard] = useState<string | null>(null);
  const beaten = c.route[c.at - 1]!;
  return (
    <>
      <div className="muster">
        <p><b>{warrior(beaten.hero).name} is beaten.</b> These three would rather march with you. Whoever you pick stays for the rest of the conquest, and starts the next battle in your hand.</p>
        <ul className="gallery offers-three">
          {c.offers.map((id) => (
            <li key={id}><button aria-pressed={card === id} aria-label={warrior(id).name} onClick={() => { setCard(id); sound("pick"); }}><CardFace id={id} ground="fair" /></button></li>
          ))}
        </ul>
        <div className="about" aria-live="polite">{card ? <Details id={card} ground="fair" /> : <p>Tap a card to read about them.</p>}</div>
        <div className="campfire" aria-hidden="true" />
      </div>
      <div className="actions"><button className="btn main" disabled={!card} onClick={() => { if (card) { sound("favour"); onRecruit(card); } }}>{card ? `Recruit ${warrior(card).name}` : "Choose one"}</button></div>
    </>
  );
}

function Army({ campaign: c, onClose, onGiveUp }: { campaign: Campaign; onClose: () => void; onGiveUp: () => void }) {
  const [sure, setSure] = useState(false);
  const [card, setCard] = useState(c.hero);
  const cards = [c.hero, ...[...c.joined].reverse(), ...c.army.filter((id) => !c.joined.includes(id)).sort((x, y) => warrior(x).cost - warrior(y).cost)];
  return (
    <Sheet title="Your army" at="army" className="army" onClose={onClose}>
      <div className="about" aria-live="polite"><Details id={card} ground="fair" /></div>
      <ul className="gallery">
        {cards.map((id) => (
          <li key={id}><button aria-pressed={card === id} aria-label={warrior(id).name} onClick={() => setCard(id)}><CardFace id={id} ground="fair" />{c.joined.includes(id) && <em>Joined</em>}</button></li>
        ))}
      </ul>
      <p>{c.army.length} warriors and {warrior(c.hero).name}. A new one joins after every win.</p>
      <button className="btn" onClick={() => (sure ? onGiveUp() : setSure(true))}>{sure ? "Yes, end this conquest" : "Give up this conquest"}</button>
    </Sheet>
  );
}

function Ending({ campaign: c, onAgain }: { campaign: Campaign; onAgain: () => void }) {
  const [party, setParty] = useState(c.phase === "won" && typeof window !== "undefined" && !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const { name } = warrior(c.hero);
  const won = c.phase === "won";
  const last = stopOf(c);
  return (
    <>
      <div className="ending">
        <div className={`portrait ${look(warrior(c.hero))}`}><WarriorArt id={c.hero} /></div>
        <h2>{won ? `${name} conquers all` : `Stopped at ${armyOf(last.hero).place}`}</h2>
        <p>{won ? `Five battles, five wins, and an army of ${c.army.length + 1}. ${LEVELS[c.difficulty].name} is conquered.`
          : `${name} won ${c.at} of ${c.route.length} battles before ${warrior(last.hero).name} won the day. ${name} needs a rest, so pick someone else to lead the next one.`}</p>
        <ol>{c.route.map((s, i) => <li key={s.hero} className={i < c.at ? "beaten" : ""}><Disc hero={s.hero} /><span>{warrior(s.hero).name}</span></li>)}</ol>
      </div>
      <div className="actions"><button className="btn main" onClick={onAgain}>Start a new conquest</button></div>
      {party && <Fireworks onDone={() => setParty(false)} />}
    </>
  );
}
