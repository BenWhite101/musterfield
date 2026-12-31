"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { COMMANDERS, commander } from "@/game/ai";
import { armyOf, LEVELS, type Difficulty } from "@/game/conquest";
import { changes, type Changes } from "@/game/changes";
import { HEROES, warrior, onGround, rescueText } from "@/game/warriors";
import {
  reachCells, rowsOf, ROWS, TALL_ROWS, hornWorth, colOf, isMuddy, isOver, strengthReports, claimedCells, heldGround, isBarred, openCells, costOf, points,
  LAST_PASS, MUSTERS, mustersLeft, reduce, rowOf, roads, turnOf, groundOf, dayOf,
} from "@/game/engine";
import { god } from "@/game/gods";
import { godTargets, isReady, pointAt, powerOf, sameTarget, targetCells } from "@/game/powers";
import type { GameAction, GameState, GodTarget, Mode } from "@/game/types";
import { WarriorArt } from "./art";
import { lesson as lessonOf } from "@/game/lessons";
import { Conquest } from "./Conquest";
import { Battle, battleClass, blownFrom, useBattle } from "./Battle";
import { Coach, finish, Leave, Lessons, prompt, useFinished } from "./Coach";
import { CardFace, Details, Money, Explain, Mark, look, Swords, Heart } from "./bits";
import { ask, Countdown, Offers, Patron, Power, RivalGod } from "./Favour";
import { Fireworks } from "./Fireworks";
import { Flyer } from "./Flyer";
import { HeroPick } from "./HeroPick";
import { Relic } from "./Pantheon";
import { godPortrait, portrait } from "./portraits";
import { begin, setMusicScene, SoundButton, useMatchSounds, useNeedsTap } from "./sound";
import { useCardDrag } from "./useCardDrag";
import { useFit } from "./useFit";
import { canUndo, rivalOf, stepOf, useMatch, type MatchAction, type MatchState } from "./useMatch";

const MODES: Record<Mode, { name: string; about: string; hard?: boolean }> = {
  normal: { name: "Normal", about: "One score at the end. The stronger side takes each road." },
  weather: { name: "Weather", about: "Adds rain, mud and a score every day for four days.", hard: true },
  mythology: { name: "Mythology", about: "Normal rules, with gods. Pick one to start, then choose a new favour every four turns." },
};

/** `warriors` is how this build reaches the gallery: a link in Next.js, a button in the one-file build. */
export function Game({ warriors }: { warriors: () => ReactNode }) {
  const { match, game, dispatch } = useMatch();
  // The braces matter: newer browsers return a promise from scrollTo, which React would take for a clean-up function.
  useEffect(() => {
    scrollTo(0, 0);
    setMusicScene(match.screen === "match" ? "match" : "title");
  }, [match.screen]);

  const screen = show({ match, game, dispatch, warriors });
  if (match.enlisting) return (
    <>
      {screen}
      <HeroPick rival="" ground="fair" gods={false} last={undefined}
        quest={{ army: (id) => armyOf(id).style, crowned: match.conquered[match.enlisting], resting: match.resting }}
        onClose={() => dispatch({ type: "STAND_DOWN" })}
        onStart={(heroes) => dispatch({ type: "SET_OUT", hero: heroes.you, seed: Math.floor(Math.random() * 2 ** 31) })} />
    </>
  );
  if (!match.picking) return screen;
  const rival = match.picking;
  const rematch = match.screen === "match" && game;
  return (
    <>
      {screen}
      <HeroPick
        rival={commander(rival).name} ground={match.mode === "weather" ? "dry" : "fair"} gods={match.mode === "mythology"} last={game?.heroes?.you}
        onClose={() => dispatch({ type: "STAND_DOWN" })}
        onStart={(heroes, patrons) => dispatch({
          type: "START", commander: rival, heroes, patrons, seed: Math.floor(Math.random() * 2 ** 31),
          // A rematch swaps who goes first.
          first: rematch ? (game.first === "you" ? "rival" : "you") : Math.random() < 0.5 ? "you" : "rival",
        })}
      />
    </>
  );
}

function show({ match, game, dispatch, warriors }: { match: MatchState; game: GameState | undefined; dispatch: Dispatch; warriors: () => ReactNode }) {
  switch (match.screen) {
    case "match": if (game) return <Match match={match} game={game} dispatch={dispatch} />;
    // falls through: with no match to show, go home
    case "menu": return <Home match={match} game={game} dispatch={dispatch} warriors={warriors} />;
    case "setup": return <Setup match={match} dispatch={dispatch} />;
    case "conquest": return match.campaign ? <Conquest key={`${match.campaign.at}${match.campaign.phase}`} campaign={match.campaign} dispatch={dispatch} /> : <Setup match={match} dispatch={dispatch} />;
    case "rules": return <Rules dispatch={dispatch} />;
    case "lessons": return <Lessons onBack={() => dispatch({ type: "GO", screen: "menu" })} onStart={(id) => dispatch({ type: "LEARN", id })} />;
  }
}

type Dispatch = (a: MatchAction) => void;

/** The title screen. The picture is a CSS background, with one for tall screens and one for wide. */
function Home({ match, game, dispatch, warriors }: { match: MatchState; game: GameState | undefined; dispatch: Dispatch; warriors: () => ReactNode }) {
  const unfinished = game && !isOver(game);
  const setup = () => dispatch({ type: "GO", screen: "setup" });
  const quest = onTheRoad(match);
  const waiting = useNeedsTap();
  const fresh = !useFinished().includes("basics") && !game; // nobody who has just arrived should miss the tutorial
  return (
    <main className="home">
      <h1>Musterfield</h1>
      {waiting && <button className="begin" onClick={begin}><span>Tap to start</span></button>}
      <nav inert={waiting}>
        {unfinished || quest
          ? <div className={`start ${unfinished && quest ? "both" : ""}`}>
              {quest && <button className="btn play" onClick={() => dispatch({ type: "GO", screen: "conquest" })}>
                Conquest<small>Stop {Math.min(quest.at + 1, quest.route.length)} of {quest.route.length}{!unfinished && ` with ${warrior(quest.hero).name}`}</small>
              </button>}
              {unfinished && <button className="btn play" onClick={() => dispatch({ type: "GO", screen: "match" })}>
                Resume<small>{quest ? `Match with ${commander(match.commander).name}` : `${MODES[game.mode].name} match with ${commander(match.commander).name}`}</small>
              </button>}
              <button className="btn" onClick={setup}>New match</button>
            </div>
          : <button className="btn play" onClick={setup}>Play</button>}
        <FlagSwitch on={match.flags} dispatch={dispatch} />
        <div>
          <button className={`btn ${fresh ? "fresh" : ""}`} onClick={() => dispatch({ type: "GO", screen: "lessons" })}>Tutorial</button>
          {warriors()}
          <button className="btn" onClick={() => dispatch({ type: "GO", screen: "rules" })}>Rules</button>
          <SoundButton />
        </div>
      </nav>
    </main>
  );
}

/** Something to turn on or off for the next match. */
function Switch({ name, on, says, onFlip }: { name: string; on: boolean; says: string; onFlip: (on: boolean) => void }) {
  return (
    <button className="switch" role="switch" aria-checked={on} onClick={() => onFlip(!on)}>
      <b>{name}</b><span>{on ? "On" : "Off"}: {says}</span><i aria-hidden="true" />
    </button>
  );
}

const FlagSwitch = ({ on, dispatch }: { on: boolean; dispatch: Dispatch }) =>
  <Switch name="Flags" on={on} says={on ? "steal ground" : "share ground"} onFlip={(on) => dispatch({ type: "FLAGS", on })} />;
const TallSwitch = ({ on, dispatch }: { on: boolean; dispatch: Dispatch }) =>
  <Switch name="Tall field" on={on} says={`${on ? TALL_ROWS : ROWS} rows`} onFlip={(on) => dispatch({ type: "TALL", on })} />;

/** A conquest that isn't over yet. */
const onTheRoad = ({ campaign }: MatchState) => (campaign && (campaign.phase === "map" || campaign.phase === "recruit") ? campaign : null);

function Setup({ match, dispatch }: { match: MatchState; dispatch: Dispatch }) {
  const { mode, quest: conquest } = match;
  const quest = onTheRoad(match);
  return (
    <main className="sheet">
      <button className="btn small" onClick={() => dispatch({ type: "GO", screen: "menu" })}>Back</button>
      <h1>New match</h1>
      <fieldset className="modes">
        <legend>Choose a mode</legend>
        {(Object.keys(MODES) as Mode[]).map((m) => (
          <label key={m} className={m}>
            <input type="radio" name="mode" value={m} checked={!conquest && mode === m} onChange={() => dispatch({ type: "MODE", mode: m })} />
            <b>{MODES[m].name}</b>{MODES[m].hard && <em>Hard mode</em>}<span>{MODES[m].about}</span>
            {m === "mythology" && <i aria-hidden="true">{["zeus", "ra", "mars"].map((id) => <img key={id} src={godPortrait(id)} alt="" />)}</i>}
          </label>
        ))}
        <label className="quest">
          <input type="radio" name="mode" value="conquest" checked={conquest} onChange={() => dispatch({ type: "QUEST" })} />
          <b>Conquest</b><span>Five battles against five heroes. Win one, and someone from their army joins yours.</span>
          <i aria-hidden="true">{["arthur", "boudica", "genghis"].map((id) => <img key={id} src={portrait(id)!} alt="" />)}</i>
        </label>
      </fieldset>
      <FlagSwitch on={match.flags} dispatch={dispatch} />
      {!conquest && <TallSwitch on={match.tall} dispatch={dispatch} />}
      {conquest && quest && <button className="btn main carry-on" onClick={() => dispatch({ type: "GO", screen: "conquest" })}>Carry on with {warrior(quest.hero).name}, stop {Math.min(quest.at + 1, quest.route.length)} of {quest.route.length}</button>}
      <h2>{!conquest ? "Choose a rival" : quest ? "Or start again" : "Choose a difficulty"}</h2>
      {conquest ? (
        <ul className="commanders levels">
          {(Object.keys(LEVELS) as Difficulty[]).map((d) => (
            <li key={d}>
              <button onClick={() => dispatch({ type: "ENLIST", difficulty: d })}>
                <b>{LEVELS[d].name}</b><span>{LEVELS[d].about}{match.conquered[d].length > 0 && <small>Conquered with {match.conquered[d].length} of {HEROES.length} heroes</small>}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : <ul className="commanders">
        {COMMANDERS.map((k) => (
          <li key={k.id}>
            <button onClick={() => dispatch({ type: "MUSTER", commander: k.id })}>
              <b>{k.name}</b><span>{k.about}</span>
            </button>
          </li>
        ))}
      </ul>}
    </main>
  );
}

function Rules({ dispatch }: { dispatch: Dispatch }) {
  return (
    <main className="sheet rules">
      <button className="btn small" onClick={() => dispatch({ type: "GO", screen: "menu" })}>Back</button>
      <div className="logo" role="img" aria-label="Musterfield" />
      <h1>Rules</h1>
      <p>Two armies, five roads, one field. Muster warriors from across history and outmatch your rival.</p>
      <ul>
        <li>Drag a card onto a glowing space, or tap the card and then the space. You can deploy on your own row, and anywhere your warriors can reach. Those spaces are marked blue for you and red for your rival, and split where either of you could go.</li>
        <li>Each card costs coin. You gain 2 coin and draw a card every turn, so passing saves up for something bigger. You can hold 6 coin.</li>
        <li>On each card, the black shield is strength and the gold coin is cost. A red seal means it attacks, a blue one protects, and a green one earns, saves or steals coin. Damage is strength lost for good.</li>
        <li>Warriors with gold crossed swords attack again at the start of each of your turns, for as long as someone's in front of them. A few, like the Berserker, turn on whoever is beside them if nobody is. Leave a rival's fighter facing one of yours, and it'll cost you.</li>
        <li>Any warrior showing 0 leaves the field, which opens the space up again. Damage defeats them, and being held back, like by a Pikeman, routs them. The only exception is a heavy warrior bogged down in mud, who stays put until it dries.</li>
        <li>Purple cards are legendary heroes, each with a power nobody else has. You pick one before every match and start with it in your hand. Your rival brings a different one.</li>
      </ul>
      <h2>Normal mode</h2>
      <ul>
        <li>Whoever has more strength on a road scores all of it. The other commander scores nothing for it, and a tie scores nothing for either.</li>
        <li>Pass whenever you like to save coin. The first {MUSTERS} times you pass in a match, you muster someone new too: draw an extra card. The match ends once you've both passed twice in a row, so saving up for a turn never costs you the match.</li>
        <li>Only the board at the end counts.</li>
      </ul>
      <h2>Mythology mode</h2>
      <ul>
        <li>Played like Normal, with gods. You pick one alongside your hero, and they wait beside your hand.</li>
        <li>Calling on a god costs nothing and doesn't use up your turn. Tap them, tap where you want them, then confirm. Each god can be used once.</li>
        <li>After every four turns each, the gods offer you both a favour. Choose one of two new gods, or keep the one you have. You can only hold one.</li>
        <li>Using a god starts the count of passes again, so your rival always gets to reply. Nobody can win with a last-second miracle.</li>
      </ul>
      <h2>Weather mode, the hard one</h2>
      <ul>
        <li>Rain turns the middle two rows to mud. Heavy warriors get bogged down and count for nothing, nimble ones gain 2 strength, steady ones don't mind.</li>
        <li>The battle lasts four days, with two turns each. A horn ends each day, and every road where you're stronger scores a point. The last day scores double. Most points across all four days wins.</li>
      </ul>
      <h2>Flags, an extra rule</h2>
      <ul>
        <li>Switch flags on from the home screen or when you set up a match. They work in every mode. A match you've already started keeps the rules it began with.</li>
        <li>You can only deploy on spaces with your flag on them. Each warrior you play plants your flag on every empty space they reach, over the top of a rival's.</li>
        <li>Flags stay when the warrior who planted them falls. Lose a warrior, and your rival gets the space they stood on. Back rows never change hands.</li>
        <li>If you've no flags left on an empty space, you can storm any space your warriors reach, except your rival's back row, whoever's flag is there. When you pick up a card, those spaces say Storm.</li>
      </ul>
      <h2>Tall field, a bigger board</h2>
      <ul>
        <li>Switch it on when you set up a match, for five rows instead of four. It works in Normal, Weather and Mythology, with or without flags.</li>
        <li>There's one more row of open ground between you and your rival, so armies take longer to meet. In Weather mode, rain turns the middle three rows to mud.</li>
      </ul>
      <h2>Conquest</h2>
      <ul>
        <li>Pick a hero and fight five others, one after another. Every hero brings an army of their own, so you'll face different warriors each time.</li>
        <li>After each win, choose one of three warriors from the army you beat. They stay for the rest of the conquest, and start the next battle in your hand.</li>
        <li>Battles use Normal rules, but most have a twist. Your rival might have extra coin, warriors already on the field, mud across the middle or a god beside them. The map shows what's coming.</li>
        <li>On Easy you can lose twice and fight again. On Normal, one loss ends it, and that hero sits out your next conquest.</li>
      </ul>
      <button className="btn main" onClick={() => dispatch({ type: "GO", screen: "setup" })}>Play</button>
    </main>
  );
}

function Match({ match, game: latest, dispatch }: { match: MatchState; game: GameState; dispatch: (a: MatchAction) => void }) {
  const rival = rivalOf(match);
  const quest = match.marching ? match.campaign : null;
  // A replay shows the board as it was, then sends the same card out again.
  const earlier = match.history.at(-2);
  // A skirmish comes between a move and the reply to it, so the move itself is one further back.
  const began = latest.events[0]?.type === "skirmish";
  const [before, moved] = began ? [match.history.at(-3), earlier!] : [earlier, latest];
  const game = match.replay && before ? before : latest;
  const last = moved.events[0];
  const showing: Exclude<GameAction, { type: "CHOOSE_GOD" | "SKIRMISH" }> | null = !match.replay ? (match.showing?.type === "CHOOSE_GOD" || match.showing?.type === "SKIRMISH" ? null : match.showing)
    : last?.type === "played" ? { type: "PLAY_CARD", card: last.card, cell: last.cell } : null;
  const over = isOver(game);
  const yours = !over && !match.replay && !game.skirmish && turnOf(game) === "you";
  const day = dayOf(game);
  const weather = groundOf(game);
  const musters = mustersLeft(game);
  const normal = game.mode !== "weather"; // Mythology plays on Normal's ground, with Normal's score
  const gods = game.gods;
  const leap = gods?.leap.you;
  const { card, cell } = match;
  /** How a card in hand differs from what is printed on it. */
  const deal = (side: "you" | "rival", id: string) => ({ extra: game.forge?.[side] ?? 0, price: costOf(game.board, side, id, gods?.leap[side]) });

  // Everything below is worked out from state on each render. None of it is stored.
  // In the tutorial, only what the current step asks for can be done.
  const lesson = match.lesson && lessonOf(match.lesson.id);
  const step = stepOf(match);
  const finished = lesson !== null && !step;
  useEffect(() => { if (finished && lesson) finish(lesson.id); }, [finished, lesson]);
  // The card being asked for might be off the end of the hand.
  useEffect(() => { if (step?.play) document.querySelector(".card.nudge")?.scrollIntoView({ inline: "center", block: "nearest" }); }, [step]);
  const offered = yours && !!gods?.offers.you.length;
  const canPlay = (id: string) => yours && !offered && (!lesson || step?.play?.card === id) && deal("you", id).price <= game.coin.you;
  // Your god is being aimed if you've tapped them on your turn. A power that needs no aim is ready straight away.
  const patron = yours && !offered && (!lesson || step?.invoke) ? gods?.held.you ?? null : null;
  const calling = patron !== null && match.god === patron;
  const targets = useMemo(() => (calling ? godTargets(game, "you").filter((t) => !step?.invoke || sameTarget(t, step.invoke)) : []), [calling, game, step]);
  const aim: GodTarget | null = match.aim ?? (targets.length === 1 && !targetCells(targets[0]!, game.board).length ? targets[0]! : null);
  const ready = calling && isReady(targets, aim);
  const hot = useMemo(() => new Set(targets.flatMap((t) => targetCells(t, game.board))), [targets, game.board]);
  const pointed = new Set(aim ? targetCells(aim, game.board) : []);
  const aiming = card !== null && canPlay(card);
  const lit = useMemo(() => (card ? openCells(game.board, "you", card, leap, game.flags) : null), [game, card, leap]);
  const asked = step?.play?.cell;
  const open = (i: number) => (aiming ? lit!.has(i) && (asked === undefined || asked === i) : hot.has(i));

  // Aiming runs the real move through the engine and shows the outcome before you commit.
  const aimed = useMemo(
    () => (card && cell !== null && open(cell) ? reduce(game, { type: "PLAY_CARD", card, cell })
      // Nobody can say where Susanoo's wind will blow, so his result stays a surprise.
      : ready && powerOf(game, patron) !== "susanoo" ? reduce(game, { type: "INVOKE", target: aim }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game, card, cell, ready, aim],
  );
  // Aiming shows the same chips ahead of time, so you can weigh up an attack before making it.
  const forecast = useMemo(() => (aimed ? changes(game, aimed) : null), [game, aimed]);
  const board = aimed?.board ?? game.board;
  const preview = aimed !== null && card !== null;
  useMatchSounds(match, preview || ready);
  const grid = useRef<HTMLDivElement>(null);
  const fx = useBattle(match, grid);
  const panel = useRef<HTMLElement>(null);
  useFit(panel);
  const score = points(normal ? { ...game, board } : game); // in Normal, aiming previews the score too
  const reports = strengthReports(board, weather);
  const totals = roads(board, weather);
  // Empty spaces each commander could deploy to. Uses the previewed board, so aiming shows what you'd gain.
  const claims = { you: claimedCells(board, "you"), rival: claimedCells(board, "rival") };
  const flags = (aimed ?? game).flags;
  const reach = new Set(forecast?.reach);
  const target = showing?.type === "PLAY_CARD" ? showing : null;
  const threat = new Set(target ? reachCells(target.card, target.cell, "rival", game.board) : showing?.type === "INVOKE" ? targetCells(showing.target, game.board) : []);
  const summoned = showing?.type === "INVOKE" ? gods?.held.rival ?? null : null;

  // What the last move did. Hidden while something else is being shown on the board.
  const report = useMemo(() => (earlier ? changes(earlier, latest) : null), [earlier, latest]);
  const impact = aimed || showing || !report ? null : report;
  // The panel goes on telling you about the move, even once a skirmish has followed it.
  const told = useMemo(() => (began && before ? changes(before, moved) : report), [began, before, moved, report]);
  const tale = impact && told;
  const spoken = began && !match.replay ? { ...game, events: moved.events } : game;
  const strike = began && impact ? skirmishText(latest, earlier!, impact, rival.name) : "";
  const delta = new Map((forecast?.effects ?? impact?.shown)?.map((e) => [e.cell, e]));
  const routed = new Set((forecast ?? impact)?.routed.map((s) => s.cell));
  const rose = new Map((forecast ?? impact)?.rose.map((s) => [s.cell, s.by === undefined ? "Rises" : "Saved"]));
  const held = new Set((forecast ?? impact)?.held.map((s) => s.cell));

  // Fireworks when the winning move has just been made, and not when coming back to a match or undoing.
  const [party, setParty] = useState(false);
  const turns = useRef(match.history.length);
  const won = over && score.you > score.rival;
  useEffect(() => {
    const moved = match.history.length === turns.current + 1;
    turns.current = match.history.length;
    if (!won) setParty(false);
    else if (moved && !matchMedia("(prefers-reduced-motion: reduce)").matches) setParty(true);
  }, [won, match.history.length]);

  const drag = useCardDrag({
    canDrag: canPlay,
    onTake: (id) => dispatch({ type: "TAKE", card: id }),
    onHover: (c) => dispatch({ type: "HOVER", cell: c }),
    onDrop: (id, c) => dispatch({ type: "MOVE", move: { type: "PLAY_CARD", card: id, cell: c } }),
    onCancel: () => dispatch({ type: "LET_GO" }),
  });
  // A god can be dragged onto the field like a card. Letting go only aims them, so there's always a chance to change your mind.
  const godDrag = useCardDrag({
    canDrag: () => patron !== null,
    onTake: (id) => { if (match.god !== id) dispatch({ type: "READ", god: id }); },
    onHover: (c) => dispatch({ type: "POINT", target: c === null ? null : pointAt(targets, null, c) }),
    onDrop: () => {},
    onCancel: () => {},
  });
  const invokeNow = () => { if (ready) dispatch({ type: "MOVE", move: { type: "INVOKE", target: aim } }); };
  const read = (id: string) => dispatch({ type: "READ", god: id });
  const inspected = !card && cell !== null && (!lesson || step?.inspect !== undefined || finished) ? game.board[cell] : null;
  const horn = spoken.events.find((e) => e.type === "horn");

  return (
    <main className={`match ${game.mode} ${game.sky ? "wet" : ""} ${over ? "over" : ""} ${drag.dragging || godDrag.dragging ? "dragging" : ""} ${lesson ? "learning" : ""} ${rowsOf(board) > ROWS ? "tall" : ""}`} data-light={step?.light}>
      <header>
        <button className={`btn small ${gods ? "icon" : ""}`} aria-label={quest ? "Map" : "Menu"} onClick={() => dispatch({ type: "GO", screen: quest ? "conquest" : "menu" })}>{gods ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.500H20M4 12H20M4 17.500H20" /></svg> : quest ? "Map" : "Menu"}</button>
        <p className="score" aria-label={`You ${score.you}, ${rival.name} ${score.rival}`}>
          <span>You</span><b className="you">{score.you}</b><b className="rival">{score.rival}</b><span>{rival.name}{!over && <small aria-label={`${game.coin.rival} coin`}>{game.coin.rival}<Money /></small>}</span>
        </p>
        {gods && !over && <RivalGod game={game} rival={rival.name} reading={match.god} onRead={read} />}
        <SoundButton />
        {(!quest || LEVELS[quest.difficulty].undo) && <button className={`btn small ${gods || quest ? "icon" : ""}`} aria-label="Undo" data-quiet disabled={match.history.length < 2 || !(yours || over) || lesson !== null || !canUndo(match)} onClick={() => dispatch({ type: "UNDO" })}>{gods || quest ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.500 4.500L4 9L8.500 13.500M4 9H14.500A5 5 0 0 1 14.500 19H9" /></svg> : "Undo"}</button>}
      </header>

      {!normal && <ol className="skies" aria-label="Forecast">
        {game.skies.map((t, w) => {
          const rung = game.horns[w];
          const won = (s: "you" | "rival") => rung!.held.filter((h) => h === s).length * rung!.worth;
          return (
            <li key={w} className={`${t} ${w === day && !over ? "now" : ""}`} aria-current={w === day && !over ? "step" : undefined}>
              <Sky rain={t === "rain"} />
              <b>{t === "rain" ? "Rain" : "Dry"}</b>
              <span>{rung ? `${won("you")} to ${won("rival")}` : hornWorth(w) === 2 ? "Double" : w === day ? "Now" : ""}</span>
            </li>
          );
        })}
      </ol>}

      <section className="field" aria-label="The field">
        <div className="totals">
          {totals.map((t, i) => (
            <b key={i} className={`rival ${t.holder === "rival" ? "holds" : ""} ${impact?.flips.some((f) => f.road === i) ? "flip" : ""}`} aria-label={`Road ${i + 1}: ${rival.name} has ${t.rival} strength`}>{t.rival}</b>
          ))}
        </div>
        <div className={`grid ${latest.events[0]?.type === "invoked" ? "awed" : ""}`} ref={grid}>
          {board.map((p, i) => {
            const muddy = isMuddy(i, weather, game.board);
            const ghost = forecast !== null && !calling && (i === forecast.played?.cell || forecast.joined.includes(i));
            const mine = !p && (flags ? flags[i] === "you" : claims.you.has(i));
            const theirs = !p && (flags ? flags[i] === "rival" : claims.rival.has(i));
            // A rival's flag you can play over, because you've no ground left or your card can go anywhere.
            const storm = theirs && !!flags && !calling && open(i);
            const cls = [
              "cell", storm && "storm", muddy && "muddy", open(i) && "open", reach.has(i) && "reached",
              !card && cell === i && p && "looked", !p && isBarred(board, i, "you") && "barred", !p && isBarred(board, i, "rival") && "barring", impact?.played?.cell === i && "fresh", step?.inspect === i && cell !== i && "nudge", target?.cell === i && "target", threat.has(i) && "threat", calling && hot.has(i) && "hot", pointed.has(i) && "pointed", battleClass(fx, i),
            ].filter(Boolean).join(" ");
            const doomed = gods?.curses.filter((c) => c.road === colOf(i));
            const where = `Row ${rowOf(i) + 1}, road ${colOf(i) + 1}, ${muddy ? "in mud" : "dry"}`;
            const who = p ? `${p.side === "you" ? "your" : `${rival.name}'s`} ${warrior(p.card).name}, ${reports[i]!.strength} strength${reports[i]!.bogged ? ", bogged" : ""}`
              : mine && theirs ? `empty, open to you and ${rival.name}` : mine ? (flags ? "empty, your flag" : "empty, open to you") : theirs ? (flags ? `empty, ${rival.name}'s flag` : `empty, open to ${rival.name}`) : "empty, unclaimed";
            return (
              <button
                key={i} className={cls} style={blownFrom(fx, i)} data-cell={i} data-open={open(i) || undefined}
                aria-label={`${where}, ${who}${open(i) ? (calling ? ", a target" : ", you can deploy here") : ""}`}
                disabled={!open(i) && !p}
                onClick={() => {
                  if (calling && hot.has(i)) dispatch({ type: "POINT", target: pointAt(targets, aim, i) });
                  else if (open(i)) dispatch({ type: "AIM", cell: i });
                  else if (p) { if (card) dispatch({ type: "PICK", card }); dispatch({ type: "AIM", cell: i }); }
                }}
              >
                {doomed?.map((c) => <i key={c.side} className={`curse ${c.side}`} />)}
                {mine && <i key="mine" className={`claim you ${theirs ? "shared" : ""} ${flags ? "flag" : ""}`} />}
                {theirs && <i key="theirs" className={`claim rival ${mine ? "shared" : ""} ${flags ? "flag" : ""}`} />}
                {storm && <i key="storm" className="storm-tag" aria-hidden="true">Storm</i>}
                {p && (
                  <span key={p.side + p.card} className={`token ${look(warrior(p.card))} ${p.side} ${ghost ? "ghost" : ""} ${reports[i]!.bogged ? "bogged" : reports[i]!.strength === 0 ? "hindered" : ""} ${p.aegis ? "warded" : ""} ${p.rising ? "rising" : ""}`}>
                    <WarriorArt id={p.card} />
                    <b>{reports[i]!.strength}<Mark report={reports[i]!} /></b>
                    {warrior(p.card).duel && <Swords />}
                    {rescueText(warrior(p.card)) && !p.treated && <Heart />}
                  </span>
                )}
                {impact?.played && impact.reach.includes(i) && <i key={`f${game.ply}`} className={`flash ${impact.played.side}`} />}
                {rose.has(i) && <i key={`r${match.history.length}${!!aimed}`} className={`chip ${aimed ? "still" : ""}`}>{rose.get(i)}</i>}
                {delta.has(i) && !rose.has(i) && <Chip key={`c${match.history.length}${!!aimed}`} effect={delta.get(i)!} still={!!aimed} swapped={!(forecast ?? impact)?.played} />}
                {routed.has(i) && <i key={`s${match.history.length}${!!aimed}`} className={`chip down gone ${aimed ? "still" : ""}`}>{removal((forecast ?? impact)!.routed.find((s) => s.cell === i)!)}</i>}
                {(forecast ?? impact)?.turned.some((t) => t.cell === i) && <i key={`t${match.history.length}${!!aimed}`} className={`chip ${aimed ? "still" : ""}`}>Turned</i>}
                {held.has(i) && !delta.has(i) && <i key={`h${match.history.length}${!!aimed}`} className={`chip ${aimed ? "still" : ""}`}>Held</i>}
              </button>
            );
          })}
          {fx.length > 0 && <Battle key={match.history.length} fx={fx} />}
        </div>
        <div className="totals">
          {totals.map((t, i) => (
            <b key={i} className={`you ${t.holder === "you" ? "holds" : ""} ${impact?.flips.some((f) => f.road === i) ? "flip" : ""}`} aria-label={`Road ${i + 1}: you have ${t.you} strength`}>{t.you}</b>
          ))}
        </div>
      </section>

      <section className="panel" aria-live="polite" ref={panel}>
        {lesson && !inspected && !(offered && match.god) && !(over && finished) ? <Coach lesson={lesson} at={match.lesson!.step} />
          : card ? <Details id={card} ground={weather} {...deal("you", card)} />
          : inspected ? <Explain id={inspected.card} ground={weather} report={reports[cell!]!} rival={rival.name} spent={inspected.treated}
              note={inspected.aegis ? "Under Athena's shield." : inspected.rising ? `Rising for ${inspected.rising} more ${inspected.rising === 1 ? "turn" : "turns"}.` : undefined} />
          : match.god ? <Power id={match.god} copying={gods?.last} back={match.god === gods?.held.you ? gods?.fallen?.you.at(-1) ?? null : undefined} note={calling && aim?.dir ? `Sweeping ${aim.dir < 0 ? "left" : "right"}. Tap the row again to turn it.` : undefined} />
          : over ? <Result game={game} rival={rival.name} />
          : <>
              {tale?.played && <ImpactMap key={game.ply} impact={tale} spaces={board.length} rival={rival.name}
                replay={yours && tale.played.side === "rival" ? () => dispatch({ type: "REPLAY", on: true }) : undefined} />}
              {gods && gods.seen.you.length > 0
                ? <Spied hand={gods.seen.you} rival={rival.name} />
                : <p className={`news ${tale?.played ? "beside" : ""}`}>
                {summoned ? `${rival.name} calls on ${god(summoned).name}.`
                  : offered ? `${news(spoken, rival.name, false, score, null, tale, strike)} The gods offer you a favour.`
                  : target ? `${rival.name} is playing ${warrior(target.card).name}.`
                  : news(spoken, rival.name, yours, score, horn?.type === "horn" ? horn.horn : null, tale, strike)}
              </p>}
            </>}
      </section>

      {finished ? (
        <Leave id={lesson.id} onLearn={(id) => dispatch({ type: "LEARN", id })} onPlay={() => dispatch({ type: "GO", screen: "setup" })} />
      ) : over && quest ? (
        <div className="actions">
          <button className="btn main" onClick={() => dispatch({ type: "SETTLE" })}>
            {score.you > score.rival ? (quest.at + 1 === quest.route.length ? "Finish the conquest" : "Choose a recruit")
              : score.you === score.rival ? "Even, so fight it again" : quest.chances ? `Use a second chance (${quest.chances} left)` : "End the conquest"}
          </button>
        </div>
      ) : over ? (
        <div className="actions">
          <button className="btn" onClick={() => dispatch({ type: "GO", screen: "setup" })}>Change rival</button>
          <button className="btn main" onClick={() => dispatch({ type: "MUSTER", commander: match.commander })}>Play {rival.name} again</button>
        </div>
      ) : offered ? (
        <Offers game={game} picked={match.god} onRead={read} onChoose={(id) => dispatch({ type: "MOVE", move: { type: "CHOOSE_GOD", god: id } })} />
      ) : (
        <>
          <div className="tray">
          {gods && <Patron game={game} yours={yours && (!lesson || !!step?.invoke || step?.light === "patron")} up={match.god !== null && match.god === (gods.held.you ?? gods.spent.you.at(-1))} handlers={gods.held.you ? godDrag.handlers(gods.held.you) : {}} onRead={read} />}
          <ul className="hand" aria-label="Your hand">
            {game.hands.you.map((id, n) => (
              <li key={game.hands.you.indexOf(id) === n ? id : `${id}-${n}`}>
                <button className={`card ${card === id ? "up" : step?.play?.card === id ? "nudge" : ""} ${drag.dragging === id ? "away" : ""} ${canPlay(id) ? "" : "dear"}`} aria-pressed={card === id}
                  aria-label={`${warrior(id).name}, ${onGround(id, weather).strength + deal("you", id).extra} strength, costs ${deal("you", id).price} coin`}
                  {...drag.handlers(id)}
                  onClick={() => dispatch({ type: "PICK", card: id })}>
                  <CardFace id={id} ground={weather} {...deal("you", id)} />
                </button>
              </li>
            ))}
          </ul>
          </div>
          <div className="actions">
            <div className="purse">
            <p className="coin" aria-label={`${game.coin.you} of 6 coin`}>
              {Array.from({ length: 6 }, (_, i) => <span key={i} className={i < game.coin.you ? (preview && i >= game.coin.you - deal("you", card!).price ? "spend" : "full") : ""}><Money /></span>)}
            </p>
            {gods && <Countdown ply={game.ply} />}
            </div>
            {preview
              ? <button className="btn main" onClick={() => dispatch({ type: "MOVE", move: { type: "PLAY_CARD", card: card!, cell: cell! } })}>Play {warrior(card!).name}</button>
              : calling && (!lesson || step?.invoke)
              ? <button className="btn main call" disabled={!ready} onClick={invokeNow}>{ready ? `Call on ${god(patron).name}` : ask(powerOf(game, patron), targets.length > 0, aim?.cell !== undefined)}</button>
              : step && !step.pass
              ? prompt(step, card !== null, rival.name) && !(inspected && step.inspect === cell)
                ? <button className="btn waiting" disabled>{prompt(step, card !== null, rival.name)}</button>
                : <button className="btn main" onClick={() => dispatch({ type: "NEXT" })}>Next</button>
              : <button className={`btn ${step ? "main nudge" : ""}`} disabled={!yours} onClick={() => dispatch({ type: "MOVE", move: { type: "PASS" } })}>{yours ? (normal && game.passes === LAST_PASS - 1 ? "Pass and end the match" : musters > 0 ? `Pass and draw (${musters} left)` : !normal || game.passes < 2 ? "Pass and save coin" : "Pass again") : game.skirmish && turnOf(game) === "you" ? "Your turn is starting" : `${rival.name} is thinking`}</button>}
          </div>
        </>
      )}
      {drag.dragging && <div ref={drag.attach} className="ghost-card" aria-hidden="true"><CardFace id={drag.dragging} ground={weather} {...deal("you", drag.dragging)} /></div>}
      {godDrag.dragging && <div ref={godDrag.attach} className="ghost-card" aria-hidden="true"><Relic god={god(godDrag.dragging)} /></div>}
      {party && <Fireworks onDone={() => setParty(false)} />}
      {showing && <Flyer patron={summoned} deal={showing.type === "PLAY_CARD" ? deal("rival", showing.card) : {}} move={showing} name={rival.name} ground={weather}
        onDone={() => dispatch(match.replay ? { type: "REPLAY", on: false } : { type: "MOVE", move: showing })} />}
    </main>
  );
}

/** Sun or raincloud for the forecast. */
function Sky({ rain }: { rain: boolean }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      {rain
        ? <><path d="M9 19Q3 19 4 13Q6 8 11 10Q14 3 20 6Q28 6 27 13Q28 19 22 19Z" fill="#5d6880" /><path d="M10 22l-2 6M16 22l-2 6M22 22l-2 6" stroke="#1d55c4" strokeWidth="2.200" strokeLinecap="round" /></>
        : <><circle cx="17" cy="15" r="7" fill="#f2a900" /><path d="M17 2v3M17 25v3M4 15h3M27 15h3M8 6l2 2M24 22l2 2M26 6l-2 2M10 22l-2 2" stroke="#f2a900" strokeWidth="2.400" strokeLinecap="round" /></>}
    </svg>
  );
}

/** The other hand, as Odin's ravens saw it. */
function Spied({ hand, rival }: { hand: string[]; rival: string }) {
  return (
    <div className="spied">
      <b>{rival} is holding</b>
      <ul>{hand.map((id, i) => <li key={i} className={look(warrior(id))}><WarriorArt id={id} /><span>{warrior(id).name}</span></li>)}</ul>
    </div>
  );
}

/** What to call someone leaving the field. */
const removal = (r: Changes["routed"][number]) => (r.fell ? "Defeated" : r.home ? "Sent home" : "Routed");

/** Floats up from a warrior whose strength just changed. */
function Chip({ effect: { from, to, pushed }, still, swapped }: { effect: Changes["shown"][number]; still: boolean; swapped: boolean }) {
  const n = to - from;
  return <i className={`chip ${n < 0 ? "down" : ""} ${still ? "still" : ""}`}>{n === 0 && pushed ? (swapped ? "Moved" : "Pushed") : n > 0 ? `+${n}` : `−${-n}`}</i>;
}

/** The board in miniature: where the card went, where its reach landed, and whose strength moved. */
function ImpactMap({ impact, spaces, rival, replay }: { impact: Changes; spaces: number; rival: string; replay?: () => void }) {
  const { played, reach, shown, routed } = impact;
  const map = (
    <span className={`map ${played!.side}`} aria-hidden="true">
      {Array.from({ length: spaces }, (_, i) => {
        const e = shown.find((x) => x.cell === i);
        const change = routed.some((x) => x.cell === i) ? "M1 2.500L2.500 1L5 3.500L7.500 1L9 2.500L6.500 5L9 7.500L7.500 9L5 6.500L2.500 9L1 7.500L3.500 5Z" : e ? (e.to > e.from ? "M1 8L5 2L9 8Z" : e.to < e.from ? "M1 3L5 9L9 3Z" : "M2 5h6v1.500H2Z") : null;
        return <i key={i} className={i === played!.cell ? "at" : reach.includes(i) ? "lit" : ""}>
          {change && <svg viewBox="0 0 10 11"><path d={change} /></svg>}
        </i>;
      })}
    </span>
  );
  return replay
    ? <button className="replay" onClick={replay} aria-label={`Show ${rival}'s move again`}>{map}<span>Replay</span></button>
    : map;
}

/** Says what a move did, keeping to the parts that matter most. */
function effectsText({ played, invoked, moved, effects, turned, routed, held, rose, plundered, stolen, ground, flips }: Changes, rival: string) {
  const whose = (e: { side: string; card: string }) => `${e.side === "you" ? "Your" : `${rival}'s`} ${warrior(e.card).name}`;
  // Warriors only move by being shoved, unless a god had something to do with it.
  const shift = (cell: number) => {
    const from = moved.find((m) => m.cell === cell)?.from ?? cell;
    return !invoked ? (played ? "is pushed back" : "marches forward") : invoked.as === "thor" ? "is knocked back" : invoked.as === "mars" ? "moves up"
      : colOf(from) === colOf(cell) ? "changes places" : `ends up on road ${colOf(cell) + 1}`;
  };
  // Everyone who left the same way shares a sentence, or a god's work could fill the screen.
  const gone = new Map<string, string[]>();
  for (const s of routed) {
    const key = `${s.side === "you" ? "Your" : `${rival}'s`}|${s.home && !s.fell ? "sent home" : s.fell ? "defeated" : "routed"}`;
    gone.set(key, [...(gone.get(key) ?? []), warrior(s.card).name]);
  }
  const parts = [...gone].map(([key, names]) => {
    const [owner, how] = key.split("|");
    return `${owner} ${new Intl.ListFormat("en-GB").format(names)} ${names.length > 1 ? "are" : "is"} ${how}. `;
  });
  parts.push(...turned.map((t) => `${t.side === "you" ? `${rival}'s` : "Your"} ${warrior(t.card).name} joins ${t.side === "you" ? "you" : rival}. `));
  parts.push(...held.slice(0, 1).map((h) => `${whose(h)} holds firm. `));
  parts.push(...rose.map((r) => (r.by === undefined ? `${whose(r)} gets back up! ` : `${whose(r)} is saved by the surgeon! `)));
  if (plundered) parts.push(played?.side === "you" ? `You steal ${rival}'s ${warrior(plundered).name}. ` : `${rival} steals your ${warrior(plundered).name}. `);
  if (stolen) parts.push((played ?? invoked)?.side === "you" ? `You take ${stolen} of ${rival}'s coin. ` : `${rival} takes ${stolen} of your coin. `);
  for (const e of effects.filter((x) => !rose.some((r) => r.cell === x.cell)).slice(0, 2 - Math.min(1, routed.length))) {
    const who = whose(e);
    const strength = e.to === e.from ? "" : `${e.to > e.from ? "rises" : "drops"} to ${e.to}`;
    parts.push(`${who} ${[e.pushed && shift(e.cell), strength].filter(Boolean).join(" and ")}. `);
  }
  for (const f of flips) parts.push(f.to === null ? `Road ${f.road + 1} is level. ` : f.to === "you" ? `You take road ${f.road + 1}. ` : `${rival} takes road ${f.road + 1}. `);
  // The flags show this anyway, so it's the first thing to go when there's a lot to tell.
  if (parts.length > 2) return parts.join("");
  if (ground.you) parts.push(`You win ${ground.you} ${ground.you > 1 ? "spaces" : "space"} from ${rival}. `);
  if (ground.rival) parts.push(`${rival} wins ${ground.rival} of your spaces. `);
  return parts.join("");
}

/** What happened at the start of a turn, before anyone moved. */
function skirmishText(after: GameState, before: GameState, impact: Changes, rival: string) {
  const e = after.events[0];
  if (e?.type !== "skirmish") return "";
  const names = [...new Set(e.blows.map((b) => warrior(before.board[b.from]!.card).name))];
  const whose = e.side === "you" ? "Your" : `${rival}'s`;
  const who = names.length ? `${whose} ${new Intl.ListFormat("en-GB").format(names)} ${names.length > 1 ? "strike" : "strikes"}. ` : e.mended.length ? `${whose} Priest heals. ` : "";
  return who + effectsText(impact, rival);
}

function news(game: GameState, rival: string, yours: boolean, score: Record<"you" | "rival", number>, horn: GameState["horns"][number] | null, impact: Changes | null, strike = "") {
  const last = game.events[0];
  const did = !last ? "" : last.type === "played"
    ? last.side === "rival" && warrior(last.card).name === rival ? `${rival} joins the battle. ` : `${last.side === "you" ? "You" : rival} played ${warrior(last.card).name}. `
    : last.type === "invoked" ? `${last.side === "you" ? "You call" : `${rival} calls`} on ${god(last.god).name}${last.as === last.god ? "" : `, who copies ${god(last.as).name}`}. ${aftermath(last.as, last.target, last.side === "you", rival, game.events.flatMap((e) => (e.type === "returned" ? [e.card] : [])).at(-1))}`
    : last.type === "chose" ? `${last.side === "you" ? "You march" : `${rival} marches`} with ${god(last.god).name}. `
    : last.type === "passed" ? `${last.side === "you" ? "You" : rival} passed${last.drew ? " and drew a card" : ""}. ` : "";
  if (horn) {
    const n = (s: "you" | "rival") => horn.held.filter((h) => h === s).length;
    const turned = game.events.find((e) => e.type === "weather");
    const lead = score.you === score.rival ? `It's level at ${score.you} each.`
      : score.you > score.rival ? `You lead ${score.you} to ${score.rival}.` : `${rival} leads ${score.rival} to ${score.you}.`;
    return `${did}The horn sounds: you hold ${n("you")} ${n("you") === 1 ? "road" : "roads"}, ${rival} holds ${n("rival")}. ${lead} ${
      turned?.type === "weather" ? (turned.weather === "rain" ? "Rain moves in." : "The sun comes out.") : "The weather holds."}`;
  }
  // Once a skirmish has followed, that's the news, and the little map still shows what the move did.
  if (strike) return did + strike + (yours && game.mode !== "weather" && game.passes === LAST_PASS - 1 ? "Pass again, and the match ends." : "");
  // Without this, it isn't obvious why spaces with a rival's flag have started glowing.
  const storm = yours && game.flags && !heldGround(game, "you") && [...claimedCells(game.board, "you", game.flags)].some((x) => !game.board[x]) ? "No ground left, so storm any space you reach." : "";
  // It says enough about ground by itself, and there's only room for so much.
  const effects = impact ? effectsText(storm ? { ...impact, ground: { you: 0, rival: 0 } } : impact, rival) : "";
  const brought = !last && game.heroes && warrior(game.heroes.rival).name !== rival ? `${rival} brings ${warrior(game.heroes.rival).name}. ` : "";
  if (!yours) return did + effects || `${brought}${rival} goes first.`;
  if (game.mode !== "weather")
    return brought + did + (game.passes === LAST_PASS - 1 ? "Pass again, and the match ends."
      : game.passes === 2 ? "That's once each. If you both pass again, the match ends."
      : game.passes === 1 ? "You can save too. The match only ends once you've both passed twice." : game.ply < 2 ? (game.gods?.held.you && last?.type !== "invoked" ? `Drag a card onto the field, or tap ${god(game.gods.held.you).name} to call on them for free.` : "Drag a card onto the field to begin.") : effects + storm || (last?.type === "invoked" ? "" : "Your turn."));
  const left = game.ply % 4 >= 2 ? "Last turn before the horn." : effects ? "" : "Drag a card onto the field.";
  return `${brought}${did}${effects}${storm || left}`;
}

/** What a god did that the numbers on the field don't show. */
function aftermath(id: string, target: GodTarget, yours: boolean, rival: string, back: string | undefined) {
  switch (id) {
    case "odin": return yours ? "" : "They draw 2 cards and see your hand. ";
    case "athena": return "Her shield is up. ";
    case "hades": return `${warrior(back ?? "peasant").name} is back in ${yours ? "your" : "their"} hand, with 2 coin. `;
    case "morrigan": return `Road ${target.road! + 1} is cursed. `;
    case "brigid": return `${yours ? "Your" : "Their"} next warrior starts with 2 extra. `;
    case "sun-wukong": return yours ? `Your next warrior can go anywhere but ${rival}'s back row, and does their skill twice. ` : "Their next warrior can go almost anywhere, and does their skill twice. ";
    case "huitzilopochtli": return "They'll grow for three more turns. ";
    default: return "";
  }
}

/** One sentence on how it was won, for when the board and the result seem to disagree. */
function story(game: GameState, rival: string) {
  const { you, rival: them } = points(game);
  if (game.mode !== "weather") return "You score a road's strength only if you hold it.";
  const last = game.horns.at(-1)!.held;
  const final = last.filter((h) => h === "you").length - last.filter((h) => h === "rival").length;
  if (you < them && final > 0) return `You won the last day, but ${rival}'s lead from the earlier ones held.`;
  if (you > them && final < 0) return `${rival} won the last day, but your lead from the earlier ones held.`;
  return "Most points across all four days wins.";
}

function Result({ game, rival }: { game: GameState; rival: string }) {
  const score = points(game);
  const diff = score.you - score.rival;
  // Weather has a column for each day, Normal has one for each road.
  const columns = game.mode === "weather"
    ? game.horns.map((b) => ({
        name: `Day ${b.day + 1}`, note: b.worth > 1 ? "double" : "",
        you: b.held.filter((h) => h === "you").length * b.worth,
        rival: b.held.filter((h) => h === "rival").length * b.worth,
      }))
    : roads(game.board, groundOf(game)).map((s, i) => ({
        name: `${i + 1}`, note: "",
        you: s.holder === "you" ? s.you : 0,
        rival: s.holder === "rival" ? s.rival : 0,
      }));
  const row = (side: "you" | "rival", name: string) => (
    <tr className={side}>
      <th scope="row">{name}</th>
      {columns.map((c) => <td key={c.name}>{c[side]}</td>)}
      <td className="total">{score[side]}</td>
    </tr>
  );
  return (
    <div className="result">
      <h2>{diff > 0 ? "The field is yours" : diff < 0 ? `${rival} takes the field` : "The armies are even"}</h2>
      <p>{story(game, rival)}</p>
      <table>
        <thead>
          <tr>
            <th scope="col">{game.mode !== "weather" && "Road"}</th>
            {columns.map((c) => <th key={c.name} scope="col">{c.name}{c.note && <small>{c.note}</small>}</th>)}
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>{row("you", "You")}{row("rival", rival)}</tbody>
      </table>
      <p>Tap a warrior to see how they got their number.</p>
    </div>
  );
}
