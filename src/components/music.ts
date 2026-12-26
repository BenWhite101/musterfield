/**
 * Background music, written for this game and played live by code: a lute, a recorder and a hand drum.
 * The chords and the feel are fixed. The recorder's tune is made up as it goes, by rules that keep it
 * singable, so it never becomes the same ten seconds on repeat.
 */
export type Scene = "title" | "match";

const BEAT = 60 / 84;
export const BAR = BEAT * 3;
const PHRASE = 8;

// Notes are steps of D Dorian, the old mode with a minor start and a bright sixth. 0 is D, 7 is the D above.
const MODE = [0, 2, 3, 5, 7, 9, 10];
const pitch = (step: number, base = 146.83) => base * 2 ** (Math.floor(step / 7) + MODE[((step % 7) + 7) % 7]! / 12);

/** Two eight-bar halves, as the root step of each bar's chord. */
const CHORDS = [
  [0, 0, 6, 0, 2, 6, 4, 0],
  [3, 0, 6, 4, 2, 3, 4, 0],
];
/** Plucking patterns: which chord note to play on each half beat. null is a rest. */
const PLUCKS: (number | null)[][] = [
  [0, 4, 7, 9, 7, 4],
  [0, null, 7, 4, 9, 7],
  [0, 7, 4, 9, null, 7],
];
/** Rhythms for one bar of tune, in beats. */
const RHYTHMS = [[2, 1], [1, 1, 1], [1.5, 0.5, 1], [1, 2], [3]];

export function createMusic(ctx: BaseAudioContext, random: () => number = Math.random) {
  const volume = ctx.createGain();
  volume.gain.value = 0;
  const soften = ctx.createBiquadFilter();
  soften.type = "lowpass";
  soften.frequency.value = 3400;
  soften.connect(volume).connect(ctx.destination);

  // Two quiet echoes give it some air without a heavy reverb.
  const echo = ctx.createDelay(1), back = ctx.createGain(), wet = ctx.createGain();
  echo.delayTime.value = BEAT / 2;
  back.gain.value = 0.28;
  wet.gain.value = 0.22;
  wet.connect(echo).connect(soften);
  echo.connect(back).connect(echo);

  /** A plucked string: a burst of noise going round a loop that dulls it each time. Made once per note, then kept. */
  const strings = new Map<number, AudioBuffer>();
  function string(step: number) {
    const kept = strings.get(step);
    if (kept) return kept;
    const rate = ctx.sampleRate, f = pitch(step), loop = Math.round(rate / f - 0.5), length = Math.round(rate * 1.9);
    const buffer = ctx.createBuffer(1, length, rate), d = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < loop; i++) d[i] = last = last * 0.55 + (Math.random() * 2 - 1) * 0.45;
    for (let i = loop; i < length; i++) d[i] = 0.4985 * (d[i - loop]! + d[Math.max(0, i - loop - 1)]!);
    let top = 0;
    for (const v of d) top = Math.max(top, Math.abs(v));
    for (let i = 0; i < length; i++) d[i] = (d[i]! / top) * Math.min(1, (length - i) / (rate * 0.2));
    strings.set(step, buffer);
    return buffer;
  }

  function pluck(t: number, step: number, loud: number) {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = string(step);
    // The loop can only be a whole number of samples long, so nudge the speed to be exactly in tune.
    s.playbackRate.value = pitch(step) / (ctx.sampleRate / (Math.round(ctx.sampleRate / pitch(step) - 0.5) + 0.5));
    g.gain.value = loud;
    s.connect(g);
    g.connect(soften);
    g.connect(wet);
    s.start(t);
  }

  function recorder(t: number, step: number, length: number, loud: number) {
    const f = pitch(step, 293.66), g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(loud, t + 0.07);
    g.gain.setValueAtTime(loud * 0.9, t + Math.max(0.08, length - 0.12));
    g.gain.linearRampToValueAtTime(0.0001, t + length);
    g.connect(soften);
    g.connect(wet);
    const sway = ctx.createOscillator(), depth = ctx.createGain();
    sway.frequency.value = 4.8;
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(length > 0.9 ? f * 0.006 : 0, t + 0.6);
    sway.connect(depth);
    for (const [times, share] of [[1, 1], [2, 0.12], [3, 0.09]] as const) {
      const o = ctx.createOscillator(), a = ctx.createGain();
      o.frequency.value = f * times;
      a.gain.value = share;
      depth.connect(o.frequency);
      o.connect(a).connect(g);
      o.start(t);
      o.stop(t + length + 0.02);
    }
    sway.start(t);
    sway.stop(t + length + 0.02);
  }

  function tap(t: number, loud: number, f: number) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.16);
    g.gain.setValueAtTime(loud, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(g).connect(soften);
    o.start(t);
    o.stop(t + 0.26);
  }

  const pick = <T,>(items: readonly T[]): T => items[Math.floor(random() * items.length)]!;

  /** Eight bars of tune. Bars 5 and 6 bring back the opening, so it sounds like someone meant it. */
  function tune(chords: number[]): { at: number; step: number; length: number }[] {
    const notes: { at: number; step: number; length: number }[] = [];
    const rhythms = [pick(RHYTHMS), pick(RHYTHMS), pick(RHYTHMS), [3]];
    const moves = rhythms.map((r) => r.map(() => pick([-2, -1, -1, 1, 1, 2])));
    let step = 4;
    for (let bar = 0; bar < PHRASE; bar++) {
      const chord = chords[bar]!, end = bar === PHRASE - 1;
      let at = bar * 3;
      rhythms[end ? 3 : bar % 4]!.forEach((length, i) => {
        step += moves[bar % 4]![i]!;
        if (i === 0 || length >= 2) {
          // Land on a note of the chord, whichever is nearest.
          const inChord = [-7, -5, -3, 0, 2, 4, 7, 9, 11].map((n) => chord + n);
          step = inChord.reduce((a, b) => (Math.abs(b - step) < Math.abs(a - step) ? b : a));
        }
        if (step > 8) step -= 2;
        if (step < 0) step += 2;
        notes.push({ at, step: end ? 0 : step, length });
        at += length;
      });
    }
    return notes;
  }

  let melody: ReturnType<typeof tune> = [];

  /** Schedules one bar. `n` counts bars from the start. */
  function bar(t: number, n: number, scene: Scene) {
    const phrase = Math.floor(n / PHRASE), i = n % PHRASE;
    const chords = CHORDS[phrase % 2]!, root = chords[i]!;
    // Keep the bass low: chords from the fifth step up drop an octave.
    const low = root >= 4 ? root - 7 : root;
    const human = () => (random() - 0.5) * 0.016;

    pick(PLUCKS).forEach((note, k) => {
      if (note !== null) pluck(Math.max(0, t + (k * BEAT) / 2 + human()), low + note, (k === 0 ? 0.5 : 0.27) * (0.85 + random() * 0.3));
    });

    // The recorder rests as often as it plays, and less often while you're thinking.
    const sings = scene === "title" ? phrase % 3 !== 0 : phrase % 4 === 1;
    if (sings) {
      if (i === 0 || !melody.length) melody = tune(chords);
      for (const note of melody) if (Math.floor(note.at / 3) === i) recorder(t + (note.at % 3) * BEAT + 0.01, note.step, note.length * BEAT * 0.94, 0.17);
    }
    if (scene === "match" && phrase > 0) {
      tap(t, 0.34, 132);
      if (i % 2) tap(t + BEAT * 2, 0.17, 176);
      if (i === PHRASE - 1) tap(t + BEAT * 2.5, 0.14, 176);
    }
  }

  let timer: ReturnType<typeof setInterval> | null = null;
  let next = 0, count = 0, scene: Scene = "title";
  const LEVEL = { title: 0.3, match: 0.2 };
  const fade = (to: number, over: number) => {
    volume.gain.cancelScheduledValues(ctx.currentTime);
    volume.gain.setTargetAtTime(to, ctx.currentTime, over / 3);
  };
  /** Keeps a second or so of music lined up, so a busy moment on screen never makes it stutter. */
  function lineUp() {
    if (next < ctx.currentTime) next = ctx.currentTime + 0.1;
    while (next < ctx.currentTime + 1.6) { bar(next, count++, scene); next += BAR; }
  }

  return {
    bar, volume,
    start() {
      if (timer) return;
      count = 0;
      timer = setInterval(lineUp, 300);
      lineUp();
      fade(LEVEL[scene], 2.5);
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
      fade(0, 0.5);
    },
    setScene(to: Scene) {
      if (scene === to) return;
      scene = to;
      if (timer) fade(LEVEL[to], 2);
    },
    /** Steps back for a horn or fanfare, then returns. */
    duck(at: number, seconds: number) {
      if (!timer) return;
      const t = ctx.currentTime + at;
      volume.gain.setTargetAtTime(LEVEL[scene] * 0.15, t, 0.08);
      volume.gain.setTargetAtTime(LEVEL[scene], t + seconds, 0.7);
    },
  };
}
