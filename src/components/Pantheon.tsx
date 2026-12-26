"use client";
import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { ELEMENT_NAME, god as find, GODS, type Element, type God } from "@/game/gods";
import { useShuffled } from "./order";
import { godPortrait } from "./portraits";
import { Sheet } from "./Sheet";
import { sound } from "./sound";

/** The gods, on a page of their own that turns to night. */
export function Pantheon({ filters }: { filters: ReactNode }) {
  const gods = useShuffled(GODS);
  const [open, setOpen] = useState<number | null>(null);
  const show = (i: number) => { setOpen(i); sound("pick"); };
  const god = open === null ? undefined : gods[open];
  return (
    <main className="gallery pantheon">
      <h1>Gods</h1>
      <div className="filters">{filters}</div>
      <p className="coming">Power cards for Mythology mode. You pick one alongside your hero, and the gods offer more every four turns. Each can be called on once.</p>
      <ul>
        {gods.map((g, i) => (
          <li key={g.id}>
            <button aria-haspopup="dialog" aria-label={`${g.name}, ${g.pantheon} god. ${g.power}, a ${ELEMENT_NAME[g.element].toLowerCase()} power`} onClick={() => show(i)}><Relic god={g} /></button>
          </li>
        ))}
      </ul>
      {god && open !== null && (
        <Sheet className="divine" title={god.name} at={god.id} onClose={() => setOpen(null)} onStep={(by) => show((open + by + gods.length) % gods.length)}>
          <div className="altar" style={colours(god)}><Relic key={god.id} god={god} awake /></div>
          <dl className="facts">
            <div><dt>Myth</dt><dd>{god.pantheon}</dd></div>
            <div><dt>Element</dt><dd>{ELEMENT_NAME[god.element]}</dd></div>
            <div><dt>Use</dt><dd>Once</dd></div>
          </dl>
          <section>
            <h3>{god.power}</h3>
            <p>{god.text}</p>
          </section>
          <p className="lore">{god.lore}</p>
        </Sheet>
      )}
    </main>
  );
}

export const colours = ({ colours: [deep, mid, bright] }: God) => ({ "--deep": deep, "--mid": mid, "--bright": bright }) as CSSProperties;

/** Stands in for a god you haven't chosen yet. */
export const ANYONE: God = { id: "", name: "Surprise me", pantheon: "Greek", element: "wisdom", power: "", text: "", lore: "", colours: ["#1c1238", "#5a43a8", "#ffd84a"] };

const FRAME = "M12 92A88 74 0 0 1 188 92V236L100 278L12 236Z";

/** A power card: an arch with a pointed foot, and the god standing out over the edge of it. `awake` sets the scene moving. */
export function Relic({ god, awake }: { god: God; awake?: boolean }) {
  const id = useId();
  return (
    <span className={`relic ${awake ? "awake" : ""}`} style={colours(god)}>
      <svg viewBox="0 0 200 292" aria-hidden="true">
        <defs>
          <clipPath id={`${id}c`}><path d={FRAME} /></clipPath>
          <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--deep)" /><stop offset=".78" stopColor="var(--mid)" /></linearGradient>
          <radialGradient id={`${id}a`} cx=".5" cy=".42" r=".5"><stop offset="0" stopColor="var(--bright)" stopOpacity=".85" /><stop offset=".45" stopColor="var(--bright)" stopOpacity=".25" /><stop offset="1" stopColor="var(--bright)" stopOpacity="0" /></radialGradient>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff3b0" /><stop offset=".4" stopColor="#e2a92b" /><stop offset=".6" stopColor="#fbe08a" /><stop offset="1" stopColor="#a86a12" /></linearGradient>
        </defs>
        <g clipPath={`url(#${id}c)`}>
          <rect width="200" height="292" fill={`url(#${id}s)`} />
          <rect className="aura" width="200" height="250" fill={`url(#${id}a)`} />
          <Scene element={god.element} />
        </g>
        <path d={FRAME} fill="none" stroke="#120d1f" strokeWidth="10" />
        <path d={FRAME} fill="none" stroke={`url(#${id}g)`} strokeWidth="6" />
      </svg>
      {god.id
        ? <img className="art" src={godPortrait(god.id)} alt="" draggable={false} loading="lazy" />
        : <svg className="art" viewBox="0 0 24 24" aria-hidden="true"><path className="star" d="M12 4L14 10L20 12L14 14L12 20L10 14L4 12L10 10Z" /></svg>}
      <svg className="front" viewBox="0 0 200 292" aria-hidden="true">
        {/* The name gets a full line to itself, and the point below holds the element in its seal. */}
        <path d="M9 203H191V245L100 290L9 245Z" fill="#17102b" stroke="#120d1f" strokeWidth="4" />
        <path d="M12 206H188V243L100 287L12 243Z" fill="#17102b" stroke={`url(#${id}g)`} strokeWidth="4" strokeLinejoin="round" />
        <circle cx="100" cy="262" r="15.500" fill="var(--deep)" stroke={`url(#${id}g)`} strokeWidth="3.500" />
        <g transform="translate(90 252) scale(.833)" fill="var(--bright)"><path d={ICON[god.element]} fillRule="evenodd" /></g>
      </svg>
      <b className={god.name.length > 13 ? "long" : ""}>{god.name}</b>
    </span>
  );
}

/** A god's face on a coin, for places too small for the whole card. */
export const Medal = ({ id }: { id: string }) => <span className="medal" style={colours(find(id))}><img src={godPortrait(id)} alt="" draggable={false} /></span>;

/** Element marks, drawn on a 24 square. */
const ICON: Record<Element, string> = {
  storm: "M14 1L4 14H11L9 23L20 9H13Z",
  sun: "M12 7a5 5 0 1 1 0 10a5 5 0 0 1 0-10ZM11 1h2v4h-2ZM11 19h2v4h-2ZM1 11h4v2H1ZM19 11h4v2h-4ZM4 5.500L5.500 4L8 6.500L6.500 8ZM16 17.500L17.500 16L20 18.500L18.500 20ZM4 18.500L6.500 16L8 17.500L5.500 20ZM16 6.500L18.500 4L20 5.500L17.500 8Z",
  wind: "M2 8H13a2 2 0 1 0-2-2.500H8.700A4.300 4.300 0 1 1 13 10.300H2ZM2 12H18.500a3.700 3.700 0 1 1-3.600 4.600h2.400a1.500 1.500 0 1 0 1.200-2.400H2ZM2 16h8a3 3 0 1 1-2.900 3.700h2.300a.8.8 0 1 0 .6-1.500H2Z",
  fire: "M12 1C13 6 19 8.500 19 15A7 7 0 0 1 5 15C5 12 6.500 10 8 8.500C8 10.500 9 11.500 10 11.500C11.500 9 10 5 12 1ZM12 13C11 15 9.500 16 9.500 18A2.600 2.600 0 0 0 14.700 18C14.700 16 13 15 12 13Z",
  wild: "M21 2C9 2 3 7 3 14C3 16 3.700 17.700 4.500 19L2 22L3.500 23L6 20.200C15 22.500 21 14 21 2ZM7 17.500C9 13 12 9.500 16 7C12.500 11 10 14 8.500 18Z",
  war: "M4 1L14 12L12.500 13.500L2 4ZM20 1L22 4L9 17L11 19L9.500 20.500L7 18L3.500 22.500L1.500 20.500L6 17L3.500 14.500L5 13L7 15ZM15 14.500L16.500 13L18 15L19.500 13.500L21 15L18.500 17.500L22.500 20.500L20.500 22.500L17 18.500Z",
  death: "M15 2A10 10 0 1 0 22 17A9 9 0 0 1 15 2Z",
  wisdom: "M12 4C18 4 22 9.500 23 12C22 14.500 18 20 12 20C6 20 2 14.500 1 12C2 9.500 6 4 12 4ZM12 7A5 5 0 1 0 12 17A5 5 0 0 0 12 7ZM12 9.500A2.500 2.500 0 1 1 12 14.500A2.500 2.500 0 0 1 12 9.500Z",
};

const spin = (n: number, step: number) => Array.from({ length: n }, (_, i) => i * step);

/** What's going on behind them. Anything with a `live` class moves when the card is awake. */
function Scene({ element }: { element: Element }) {
  switch (element) {
    case "storm": return <>
      <path className="live flicker" d="M38 40L22 98L38 94L20 150L34 146L18 206L58 128L42 132L64 82L47 86L60 44Z" fill="var(--bright)" />
      <path className="live flicker late" d="M160 48L146 96L160 93L148 138L162 134L152 186L184 116L170 120L186 78L172 81L180 52Z" fill="var(--bright)" opacity=".85" />
      <g fill="var(--deep)"><path d="M-10 58Q6 30 34 42Q48 14 82 28Q112 8 134 30Q168 18 178 44Q204 42 210 66V-10H-10Z" /><path d="M-10 40Q14 18 40 28Q66 4 98 18Q132 2 150 22Q184 14 210 44V-10H-10Z" opacity=".7" /></g>
    </>;
    case "sun": return <>
      <g className="live turn" fill="var(--bright)" opacity=".5">{spin(16, 22.5).map((a) => <path key={a} d="M100 98L92 -80H108Z" transform={`rotate(${a} 100 98)`} />)}</g>
      <circle cx="100" cy="98" r="62" fill="none" stroke="var(--bright)" strokeWidth="3" opacity=".8" /><circle cx="100" cy="98" r="52" fill="var(--bright)" opacity=".55" />
    </>;
    case "wind": return <g fill="none" stroke="var(--bright)" strokeWidth="5" strokeLinecap="round">
      <path className="live drift" d="M-10 84H52Q74 84 72 64Q68 48 54 54Q46 60 54 66" opacity=".75" />
      <path className="live drift late" d="M210 74H156Q134 74 138 52Q144 38 156 46Q162 54 153 58" opacity=".7" />
      <path className="live drift" d="M210 128H168Q148 130 150 148Q156 162 168 154Q172 146 164 143" opacity=".55" />
      <path className="live drift late" d="M-10 142H30Q50 144 47 162Q42 174 31 168Q26 160 34 157" opacity=".55" />
      <path d="M-10 212Q14 184 40 198Q62 176 92 194Q126 172 150 194Q184 180 212 208V240H-10Z" fill="var(--bright)" stroke="none" opacity=".4" />
    </g>;
    case "fire": return <>
      <g transform="matrix(1 0 0 1.38 0 -87)">
      <path className="live sway" d="M-6 230V128Q14 150 16 116Q36 136 34 88Q62 124 58 150Q76 128 72 98Q104 130 100 158Q122 136 120 92Q146 122 142 146Q164 120 160 84Q184 116 182 140Q196 130 206 108V230Z" fill="var(--bright)" opacity=".5" />
      <path className="live sway late" d="M-6 230V172Q18 184 22 152Q44 172 46 188Q62 166 60 140Q88 168 88 192Q108 168 112 146Q132 170 134 188Q154 168 156 142Q180 168 182 184Q196 176 206 158V230Z" fill="var(--bright)" opacity=".75" />
      </g>
      <g className="live rise" fill="var(--bright)">{[[30, 62, 3], [52, 40, 2], [160, 58, 3], [142, 34, 2], [176, 88, 2.5], [22, 98, 2], [100, 30, 2]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>
    </>;
    case "wild": return <>
      <circle cx="100" cy="86" r="50" fill="var(--bright)" opacity=".4" />
      <g fill="var(--deep)"><path d="M14 230Q30 150 22 96Q8 78 -8 74L-6 62Q16 66 26 80Q26 50 14 24L24 18Q40 52 38 84Q50 66 68 60L70 68Q48 78 41 104Q42 160 58 230Z" /><path d="M186 230Q172 156 180 104Q192 84 210 80L208 68Q188 70 178 86Q180 54 192 30L182 24Q164 54 165 90Q154 74 136 66L134 75Q154 86 162 110Q160 166 146 230Z" /></g>
      <g className="live sway" fill="var(--bright)" opacity=".8">{[[44, 48, 20], [66, 34, -30], [138, 44, 60], [158, 62, -20], [24, 56, 80], [182, 60, 40], [100, 26, 10]].map(([x, y, a]) => <path key={x} d="M0 0Q8 -10 18 -2Q10 8 0 0Z" transform={`translate(${x} ${y}) rotate(${a})`} />)}</g>
    </>;
    case "war": return <>
      <g fill="var(--bright)" opacity=".28">{spin(9, 22.5).map((a) => <path key={a} d="M100 214L82 -60H118Z" transform={`rotate(${a - 90} 100 214)`} />)}</g>
      <g stroke="var(--deep)" strokeWidth="5" fill="var(--deep)">{[[26, -8], [52, -3], [148, 3], [174, 8]].map(([x, a]) => <g key={x} transform={`translate(${x} 60) rotate(${a})`}><path d="M0 0V170" /><path d="M0 -26L9 0L0 8L-9 0Z" stroke="none" /><path className="live wave" d="M3 14Q18 8 30 16V46Q18 38 3 46Z" stroke="none" transform={x! > 100 ? "scale(-1 1)" : undefined} /></g>)}</g>
      <g className="live rise" fill="var(--bright)">{[[40, 44, 2.5], [84, 32, 2], [122, 40, 2.5], [164, 38, 2], [100, 56, 2]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>
    </>;
    case "death": return <>
      <path d="M128 40A54 54 0 1 0 154 122A44 44 0 0 1 128 40Z" fill="var(--bright)" opacity=".75" />
      <g className="live drift" fill="var(--deep)">{[[40, 74, 1], [164, 66, .8], [58, 48, .6], [150, 112, .7], [28, 124, .75]].map(([x, y, s]) => <path key={x} d="M-2 -3Q-9 -13 -25 -12Q-16 -7 -12 0Q-7 -1 -3 3L-5 12L0 10L5 12L3 3Q7 -1 12 0Q16 -7 25 -12Q9 -13 2 -3L0 -8Z" transform={`translate(${x} ${y}) scale(${s})`} />)}</g>
      <g fill="var(--bright)"><path className="live sway" d="M-10 190Q24 168 52 186Q92 206 122 182Q160 164 212 190V240H-10Z" opacity=".2" /><path className="live sway late" d="M-10 206Q34 186 70 202Q118 218 150 198Q186 186 212 204V240H-10Z" opacity=".25" /></g>
    </>;
    case "wisdom": return <>
      <g className="live turn" fill="none" stroke="var(--bright)" opacity=".7"><circle cx="100" cy="98" r="80" strokeWidth="2" /><circle cx="100" cy="98" r="66" strokeWidth="2" />{spin(12, 30).map((a, i) => <path key={a} d={["M100 22V32M96 27H104", "M97 22L103 27L97 32", "M97 32V22L103 26L97 28"][i % 3]} strokeWidth="2.200" transform={`rotate(${a} 100 98)`} />)}</g>
      <g className="live twinkle" fill="var(--bright)">{[[26, 74, 5], [172, 70, 6], [60, 38, 4], [144, 36, 4], [30, 140, 4], [176, 142, 5], [100, 24, 4]].map(([x, y, r]) => <path key={x} d={`M${x} ${y! - r!}Q${x} ${y} ${x! + r!} ${y}Q${x} ${y} ${x} ${y! + r!}Q${x} ${y} ${x! - r!} ${y}Q${x} ${y} ${x} ${y! - r!}Z`} />)}</g>
    </>;
  }
}
