"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { cues, type Cue } from "@/game/cues";
import { createMusic, type Scene } from "./music";
import { createSynth } from "./synth";
import { current, type MatchState } from "./useMatch";

const KEY = "musterfield-sound";
/** Tapping the button goes round these in order. */
const SETTINGS = ["on", "effects", "off"] as const;
type Setting = (typeof SETTINGS)[number];
const LABEL: Record<Setting, string> = { on: "Sound: music and effects", effects: "Sound: effects only", off: "Sound: off" };

let setting: Setting = "on";
let ctx: AudioContext | null = null;
let synth: ReturnType<typeof createSynth> | null = null;
let music: ReturnType<typeof createMusic> | null = null;
let scene: Scene = "title";
/** True once someone has tapped past the title, or if the browser let the music play without that. */
let begun = false;
const listeners = new Set<() => void>();
const listen = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

if (typeof window !== "undefined") {
  try { setting = SETTINGS.find((s) => s === localStorage.getItem(KEY)) ?? "on"; } catch { /* sound stays on */ }
  // Browsers only allow sound after a tap or key press, so wake it on the first one,
  // and again if the phone has paused it in the background.
  for (const type of ["pointerdown", "pointerup", "keydown"]) addEventListener(type, wake, true);
  // Never keep playing from a pocket or another tab.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void ctx?.suspend().catch(() => {});
    else if (ctx && begun) wake();
  });
}

/** Everything that gives a little when it's pressed. Cards make their own sounds, so they're only here for the bounce. */
const SPRINGY = ".btn, .commanders button, .lessons button, .modes label, .replay, .card, .heroes button, .gallery li button, .patron, .offers button, .theirs";
/** Buttons that already have something to say. */
const SPEAKS = "[data-quiet], .card, .heroes button, .gallery li button, .patron, .offers button, .theirs";

if (typeof document !== "undefined") {
  // One listener for every button there is, or will be.
  document.addEventListener("click", (e) => {
    const el = e.target instanceof Element ? e.target.closest<HTMLElement>(SPRINGY) : null;
    if (!el) return;
    if (!el.matches(SPEAKS)) sound(el.matches(".main, .play, .commanders button, .lessons button") ? "press" : el.matches(".small") ? "back" : "tap");
    // A quick tap can be over before the pressed look is drawn, so there's always a bounce to show it landed.
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      el.animate([{ scale: 0.94 }, { scale: 1.025, offset: 0.6 }, { scale: 1 }], { duration: 190, easing: "ease-out" });
  }, true);
}

/** Set by the first tap, so a context that starts running before it must have been allowed to play by itself. */
let gesture = false;

/** Leaves the "Tap to start" screen. */
export function begin() {
  begun = true;
  listeners.forEach((f) => f());
}

/**
 * Whether to ask for a tap before showing the menu. Browsers keep a page silent until it has been
 * tapped, so that first tap is what brings the music in. Nobody with music off is asked.
 */
export function useNeedsTap() {
  useEffect(() => { if (!begun && !ctx) wake(); }, []); // some browsers allow it straight away
  return useSyncExternalStore(listen, () => setting === "on" && !begun, () => true);
}

function wake(e?: Event) {
  if (e) gesture = true;
  if (setting === "off") return;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      ctx.addEventListener("statechange", () => { if (ctx?.state === "running" && !gesture) begin(); });
    }
    synth ??= createSynth(ctx);
    if (ctx.state !== "running") void ctx.resume().catch(() => {});
    if (setting === "on") {
      music ??= createMusic(ctx);
      music.setScene(scene);
      music.start();
    }
  } catch { /* no audio here: the game plays on in silence */ }
}

/** How long the music steps back for each big sound, in seconds. */
const DUCK: Partial<Record<Cue, number>> = { summon: 1.4, start: 1.8, trumpet: 0.8, horn: 1.3, win: 2.7, defeat: 2.6, draw: 1.5 };

export function sound(cue: Cue, at = 0) {
  if (setting === "off" || !synth || ctx?.state === "closed") return;
  synth(cue, at);
  const quiet = DUCK[cue];
  if (quiet) music?.duck(at, quiet);
}

export function setMusicScene(to: Scene) {
  scene = to;
  music?.setScene(to);
}

function nextSetting() {
  setting = SETTINGS[(SETTINGS.indexOf(setting) + 1) % SETTINGS.length]!;
  try { localStorage.setItem(KEY, setting); } catch { /* just for this visit */ }
  if (setting !== "on") music?.stop();
  if (setting === "off") void ctx?.suspend().catch(() => {});
  else { wake(); sound("take"); }
  listeners.forEach((f) => f());
}

export function SoundButton() {
  const now = useSyncExternalStore(listen, () => setting, () => "on" as Setting);
  return (
    <button className="btn small icon" data-quiet onClick={nextSetting} aria-label={LABEL[now]} title={LABEL[now]}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {now === "on"
          ? <><path d="M9 17.500V5L19.500 3V15.500" /><ellipse className="solid" cx="6.300" cy="17.800" rx="3" ry="2.500" /><ellipse className="solid" cx="16.800" cy="15.800" rx="3" ry="2.500" /></>
          : <><path className="solid" d="M3 9H7.500L13 4.500V19.500L7.500 15H3Z" /><path d={now === "effects" ? "M16.500 9Q18.500 12 16.500 15M19 6.500Q23 12 19 17.500" : "M16.500 9.500L21.500 14.500M21.500 9.500L16.500 14.500"} /></>}
      </svg>
    </button>
  );
}

/** Listens to a match and plays what happens in it. */
export function useMatchSounds(match: MatchState, aiming: boolean) {
  const seen = useRef({ turns: -1, replay: false });
  const game = current(match);

  useEffect(() => {
    const was = seen.current;
    const now = match.history.length;
    seen.current = { turns: now, replay: match.replay };
    const landed = was.replay && !match.replay && was.turns === now; // a replay has just finished
    if (!game || (was.turns === now && !landed)) return;
    if (now === 1) sound("start");
    else if (landed || was.turns === now - 1) {
      const back = landed && now > 2 && game.events[0]?.type === "skirmish" ? 1 : 0; // a replay is of the move before it
      for (const { cue, at } of cues(match.history.at(-2 - back)!, match.history.at(-1 - back)!)) sound(cue, at);
    }
    else if (was.turns > now) sound("undo");
  }, [game, match.history, match.replay]);

  useEffect(() => { if (match.card || match.god) sound("pick"); }, [match.card, match.god]);
  useEffect(() => { if (aiming) sound("aim"); }, [aiming, match.cell]);
  const flying = !!(match.showing && match.showing.type !== "PASS") || match.replay;
  useEffect(() => { if (flying) sound("fly"); }, [flying]);
}
