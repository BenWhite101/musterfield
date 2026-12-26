/** Plays commanders against each other to check the match is fair. Run: npm run balance */
import { chooseMove, commander, type CommanderId } from "../src/game/ai";
import { WARRIORS } from "../src/game/warriors";
import { isOver, newGame, points, reduce, turnOf } from "../src/game/engine";
import type { Mode, Side } from "../src/game/types";

const N = Number(process.argv[2] ?? 300);
function series(a: CommanderId, b: CommanderId, mode: Mode, track = false) {
  let turns = 0, win = 0, draw = 0, first = 0, decided = 0;
  const played = new Map<string, [number, number]>();
  for (let i = 0; i < N; i++) {
    let s = newGame(1000 + i, i % 2 ? "you" : "rival", mode);
    const used: Record<Side, string[]> = { you: [], rival: [] };
    while (!isOver(s)) {
      const side = turnOf(s);
      const m = chooseMove(s, commander(side === "you" ? a : b));
      if (m.type === "PLAY_CARD") used[side].push(m.card);
      s = reduce(s, m);
    }
    turns += s.ply;
    const p = points(s);
    if (p.you === p.rival) { draw++; continue; }
    const w: Side = p.you > p.rival ? "you" : "rival";
    decided++;
    if (w === "you") win++;
    if (w === s.first) first++;
    for (const side of ["you", "rival"] as const) for (const c of used[side]) {
      const r = played.get(c) ?? [0, 0];
      r[1]++; if (side === w) r[0]++;
      played.set(c, r);
    }
  }
  console.log(`${mode}, ${(turns / N).toFixed(0)} turns, ${a} v ${b}: ${a} wins ${((win / decided) * 100).toFixed(0)}%, draws ${((draw / N) * 100).toFixed(0)}%, first player wins ${((first / decided) * 100).toFixed(0)}%`);
  if (track) for (const c of WARRIORS) {
    const r = played.get(c.id) ?? [0, 0];
    console.log(`  ${c.name.padEnd(12)} played ${String(r[1]).padStart(4)}  won ${((r[0] / (r[1] || 1)) * 100).toFixed(0)}%`);
  }
}
for (const mode of ["weather", "normal"] as const) {
  series("edda", "edda", mode, true);
  series("edda", "tam", mode);
  series("osric", "edda", mode);
}
