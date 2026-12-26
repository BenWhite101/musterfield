import type { Cue } from "@/game/cues";

/**
 * Every sound in the game, made from oscillators and noise. No audio files.
 * Takes any audio context, so tests can render sounds offline as well as out loud.
 */
export function createSynth(ctx: BaseAudioContext) {
  const out = ctx.createDynamicsCompressor();
  out.threshold.value = -14; out.ratio.value = 5; out.attack.value = 0.003; out.release.value = 0.2;
  out.connect(ctx.destination);

  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  // A short, dark echo, as if everything happens in the same open field.
  const hall = ctx.createConvolver();
  const tail = ctx.createBuffer(2, ctx.sampleRate * 1.4, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = tail.getChannelData(c);
    let smooth = 0;
    for (let i = 0; i < d.length; i++) {
      smooth += ((Math.random() * 2 - 1) - smooth) * 0.35;
      d[i] = smooth * (1 - i / d.length) ** 3;
    }
  }
  hall.buffer = tail;
  const send = ctx.createGain();
  send.gain.value = 0.35;
  send.connect(hall).connect(out);

  let level = 1;

  /** A volume shape: quick rise, then a fade. */
  function shape(t: number, peak: number, attack: number, length: number, wet: boolean) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak * level, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    g.connect(out);
    if (wet) g.connect(send);
    return g;
  }

  function tone(t: number, type: OscillatorType, from: number, to: number, peak: number, length: number, attack = 0.004, wet = false) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + length * 0.8);
    o.connect(shape(t, peak, attack, length, wet));
    o.start(t);
    o.stop(t + length + 0.02);
  }

  function hiss(t: number, filter: BiquadFilterType, from: number, to: number, q: number, peak: number, length: number, attack = 0.003, wet = false) {
    const n = ctx.createBufferSource();
    n.buffer = noise;
    n.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + length);
    n.connect(f).connect(shape(t, peak, attack, length, wet));
    n.start(t, Math.random());
    n.stop(t + length + 0.02);
  }

  /** Struck metal: notes that don't belong together, dying away at different speeds. */
  function metal(t: number, notes: number[], peak: number, length: number) {
    notes.forEach((f, i) => tone(t, i % 2 ? "sine" : "triangle", f * (0.985 + Math.random() * 0.03), f * 0.995, peak / (1 + i * 0.35), length * (1 - i * 0.12), 0.002, true));
  }

  /** Brass: buzzy, slightly out of tune with itself, and brighter in the middle of the note. */
  function brass(t: number, f: number, length: number, peak: number, bright = 5) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak * level, t + 0.06);
    g.gain.setValueAtTime(peak * level, t + length * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length + 0.12);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.Q.value = 1.2;
    lp.frequency.setValueAtTime(f * 1.5, t);
    lp.frequency.linearRampToValueAtTime(f * bright, t + Math.min(0.18, length * 0.4));
    lp.frequency.linearRampToValueAtTime(f * 2, t + length + 0.12);
    lp.connect(g);
    g.connect(out);
    g.connect(send);
    for (const cents of [-7, 0, 6]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.detune.value = cents;
      o.frequency.setValueAtTime(f * 0.94, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.07);
      o.connect(lp);
      o.start(t);
      o.stop(t + length + 0.15);
    }
  }

  const drum = (t: number, peak: number, f = 92) => {
    tone(t, "sine", f, f * 0.5, peak, 0.34, 0.003, true);
    hiss(t, "lowpass", 900, 200, 0.7, peak * 0.4, 0.09);
  };
  const D3 = 146.8, A3 = 220, D4 = 293.7, E4 = 329.6, F4 = 349.2, FS4 = 370, G4 = 392, A4 = 440, D5 = 587.3;

  const play: Record<Cue, (t: number) => void> = {
    start: (t) => { brass(t, D3, 0.42, 0.16); brass(t + 0.46, A3, 1.15, 0.2, 6); brass(t + 0.46, D3, 1.15, 0.1); drum(t + 0.46, 0.5); },
    pick: (t) => { hiss(t, "bandpass", 2300, 4200, 1.4, 0.22, 0.07); hiss(t + 0.03, "bandpass", 1500, 900, 1, 0.1, 0.05); },
    // Buttons: a knuckle on a wooden table, a firmer one, and one stepping away.
    tap: (t) => { tone(t, "triangle", 760, 430, 0.2, 0.045); hiss(t, "bandpass", 2600, 1500, 1.2, 0.16, 0.03); },
    press: (t) => { tone(t, "triangle", 420, 190, 0.34, 0.08); hiss(t, "bandpass", 1900, 800, 1, 0.24, 0.045); tone(t + 0.055, "triangle", 880, 880, 0.09, 0.11, 0.004, true); },
    back: (t) => { tone(t, "triangle", 520, 330, 0.2, 0.055); hiss(t, "bandpass", 1700, 900, 1.2, 0.14, 0.035); tone(t + 0.05, "triangle", 330, 250, 0.12, 0.07); },
    aim: (t) => tone(t, "sine", 620, 700, 0.09, 0.06),
    fly: (t) => hiss(t, "bandpass", 500, 1900, 1.1, 0.13, 0.42, 0.16),
    undo: (t) => { hiss(t, "bandpass", 3600, 1500, 1.4, 0.2, 0.1); tone(t, "sine", 520, 330, 0.08, 0.14); },
    pass: (t) => { drum(t, 0.32, 78); drum(t + 0.17, 0.22, 78); },
    land: (t) => { tone(t, "sine", 190, 80, 0.5, 0.17); tone(t, "triangle", 320, 170, 0.12, 0.08); hiss(t, "lowpass", 1900, 400, 0.7, 0.34, 0.1); },
    stomp: (t) => { tone(t, "sine", 125, 42, 0.7, 0.32, 0.003, true); tone(t, "triangle", 260, 120, 0.16, 0.12); hiss(t, "lowpass", 800, 120, 0.7, 0.42, 0.18); metal(t + 0.02, [840, 1310, 1980], 0.035, 0.16); },
    clash: (t) => { hiss(t, "highpass", 3200, 5200, 0.7, 0.24, 0.07); metal(t, [1180, 1790, 2610, 3530, 4700], 0.13, 0.6); metal(t + 0.09, [1420, 2170, 3090], 0.06, 0.35); },
    arrow: (t) => { tone(t, "triangle", 210, 120, 0.26, 0.12); hiss(t + 0.02, "bandpass", 1500, 3400, 2.2, 0.2, 0.17, 0.05); tone(t + 0.18, "sine", 230, 95, 0.4, 0.1); hiss(t + 0.18, "bandpass", 1200, 500, 1, 0.26, 0.06); },
    cannon: (t) => { hiss(t, "lowpass", 2600, 60, 0.7, 0.85, 0.95, 0.004, true); tone(t, "sine", 88, 27, 0.9, 0.7, 0.004, true); },
    shield: (t) => { metal(t, [410, 655, 1090, 1570], 0.16, 0.36); hiss(t, "bandpass", 1300, 700, 1, 0.24, 0.06); },
    rout: (t) => { [D4, 247, 185].forEach((f, i) => tone(t + i * 0.09, "triangle", f, f * 0.92, 0.2, 0.17, 0.006, true)); tone(t + 0.29, "sine", 130, 45, 0.55, 0.24); },
    coin: (t) => { [2093, 2794, 3322].forEach((f, i) => metal(t + i * 0.075, [f, f * 1.51], 0.07, 0.3)); },
    roll: (t) => { for (let i = 0; i < 7; i++) { hiss(t + i * 0.052, "bandpass", 1900, 1300, 0.8, 0.08 + i * 0.022, 0.07); tone(t + i * 0.052, "triangle", 205, 150, 0.06 + i * 0.012, 0.07); } },
    trumpet: (t) => { brass(t, D4, 0.1, 0.09, 7); brass(t + 0.13, D4, 0.1, 0.09, 7); brass(t + 0.26, A4, 0.36, 0.11, 7); },
    take: (t) => { tone(t, "triangle", D4, D4, 0.15, 0.22, 0.008, true); tone(t + 0.1, "triangle", A4, A4, 0.17, 0.42, 0.008, true); },
    "lose-road": (t) => { tone(t, "triangle", F4, F4, 0.12, 0.2, 0.008, true); tone(t + 0.1, "triangle", A3, A3 * 0.98, 0.14, 0.38, 0.008, true); },
    horn: (t) => { brass(t, A3, 0.95, 0.17, 5); brass(t, D3, 0.95, 0.1); },
    // A handful of bells, climbing.
    favour: (t) => { [D4, A4, D5, 659.3, 880, 1174.7].forEach((f, i) => { tone(t + i * 0.085, "triangle", f, f, 0.1, 0.9, 0.01, true); tone(t + i * 0.085, "sine", f * 2, f * 2, 0.03, 0.6, 0.01, true); }); },
    // A great gong, and something waking up underneath it.
    summon: (t) => { metal(t, [98, 147.6, 233, 311, 452], 0.2, 2); tone(t, "sine", 55, 73, 0.5, 1.1, 0.25, true); hiss(t, "bandpass", 300, 1400, 0.8, 0.12, 0.6, 0.4, true); },
    thunder: (t) => { hiss(t, "highpass", 1800, 5200, 0.6, 0.5, 0.11); hiss(t + 0.03, "lowpass", 1500, 60, 0.7, 0.8, 1.5, 0.006, true); tone(t + 0.03, "sine", 74, 30, 0.6, 0.9, 0.005, true); },
    gust: (t) => { hiss(t, "bandpass", 350, 1700, 0.9, 0.4, 0.55, 0.25, true); hiss(t + 0.4, "bandpass", 1500, 260, 0.9, 0.34, 0.8, 0.08, true); },
    crows: (t) => { [0, 0.2, 0.46].forEach((d, i) => { hiss(t + d, "bandpass", 1500 - i * 130, 900, 5, 0.5, 0.15, 0.02, true); tone(t + d, "sawtooth", 560 - i * 40, 390, 0.05, 0.14, 0.015, true); }); tone(t, "sine", 82, 58, 0.3, 1, 0.1, true); },
    // A thump you feel, then the crackle after it.
    firework: (t) => { tone(t, "sine", 105, 38, 0.6, 0.4, 0.004, true); hiss(t, "lowpass", 1700, 130, 0.7, 0.5, 0.45, 0.004, true); for (let i = 0; i < 7; i++) hiss(t + 0.22 + i * 0.07 + Math.random() * 0.05, "highpass", 4200, 6000, 0.7, 0.13 * (1 - i / 9), 0.03); },
    finale: (t) => { tone(t, "sine", 84, 27, 0.8, 0.8, 0.004, true); hiss(t, "lowpass", 2300, 70, 0.7, 0.7, 1, 0.004, true); for (let i = 0; i < 18; i++) hiss(t + 0.25 + i * 0.075 + Math.random() * 0.05, "highpass", 4200, 7000, 0.7, 0.16 * (1 - i / 20), 0.03); },
    rain: (t) => { hiss(t, "bandpass", 2600, 3000, 0.4, 0.13, 2.8, 0.8); hiss(t + 0.35, "lowpass", 240, 55, 0.7, 0.62, 1.9, 0.12, true); },
    sun: (t) => { [D4, FS4, A4, D5].forEach((f, i) => tone(t + i * 0.11, "triangle", f, f, 0.11, 0.6, 0.02, true)); },
    win: (t) => {
      ([[0, A3, 0.13], [0.16, D4, 0.13], [0.32, FS4, 0.13], [0.48, A4, 0.34], [0.88, G4, 0.13], [1.04, A4, 0.13], [1.2, D5, 1.1]] as const).forEach(([d, f, l]) => brass(t + d, f, l, 0.13, 6));
      brass(t + 0.48, D4, 0.34, 0.08); brass(t + 1.2, FS4, 1.1, 0.08); brass(t + 1.2, D4, 1.1, 0.08);
      drum(t + 0.48, 0.5); drum(t + 1.04, 0.35); drum(t + 1.2, 0.65);
    },
    defeat: (t) => { ([[0, F4, 0.4], [0.46, E4, 0.4], [0.92, D4, 1.2]] as const).forEach(([d, f, l]) => brass(t + d, f / 2, l, 0.17, 4)); brass(t + 0.92, D3 / 2, 1.2, 0.13, 4); drum(t + 0.92, 0.55, 70); },
    draw: (t) => { brass(t, D4, 0.3, 0.11); brass(t + 0.38, D4, 0.7, 0.12); brass(t + 0.38, A3, 0.7, 0.09); drum(t + 0.38, 0.4); },
  };
  // The mix. Small sounds you hear constantly sit under the action, and horns don't drown it.
  const MIX: Record<Cue, number> = {
    start: 0.62, pick: 4.5, aim: 2.6, tap: 2.3, press: 1.4, back: 1.7, fly: 3.2, undo: 3.2, pass: 0.9,
    land: 1.5, stomp: 0.95, clash: 2.1, arrow: 1, cannon: 0.75, shield: 2.4, rout: 0.65,
    coin: 2.3, roll: 2.8, trumpet: 1, take: 1.3, "lose-road": 1.4,
    favour: 1.4, summon: 0.6, thunder: 0.8, gust: 1.5, crows: 0.95,
    firework: 0.5, finale: 0.6,
    horn: 0.6, rain: 1.8, sun: 1.5, win: 0.75, defeat: 0.55, draw: 0.75,
  };

  return (cue: Cue, at = 0) => {
    level = MIX[cue];
    play[cue](ctx.currentTime + 0.01 + at);
  };
}
