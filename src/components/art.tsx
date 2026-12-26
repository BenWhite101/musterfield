import type { ReactNode } from "react";
import { warrior } from "@/game/warriors";
import { portrait } from "./portraits";

/**
 * Original warriors, built from a few shared parts on a 100 x 100 grid so they read as one set.
 * Fills: k ink, p white, y gold, r red, b blue, g green, s steel, w wood, n brown, o tan, d dusk, c1-c4 skin.
 * Lines: l ink, ls steel, lw wood, ln brown, lp white, ly gold.
 */
const Body = ({ c }: { c: string }) => <path className={c} d="M18 104 Q18 61 50 61 Q82 61 82 104Z" />;
const Eyes = ({ y = 43, gap = 6 }) => <><circle className="k z" cx={50 - gap} cy={y} r="2.300" /><circle className="k z" cx={50 + gap} cy={y} r="2.300" /></>;
const Head = ({ c = "c1", y = 42, r = 17 }) => <><circle className={c} cx="50" cy={y} r={r} /><Eyes y={y + 1} /></>;
const Pole = ({ x = 87, top = 20, c = "w" }) => <rect className={c} x={x - 2.4} y={top} width="4.800" height={106 - top} rx="1" />;
const Sword = ({ x = 87 }) => <>
  <path className="s" d={`M${x - 5} 14L${x} 4L${x + 5} 14V66H${x - 5}Z`} />
  <path className="y" d={`M${x - 12} 65h24v6h-24z`} /><rect className="n" x={x - 3} y="71" width="6" height="15" rx="2" />
</>;
const Hood = ({ c }: { c: string }) => <path className={c} d="M26 66 Q22 17 50 15 Q78 17 74 66 Q50 76 26 66Z" />;
const Round = ({ c, children }: { c: string; children?: ReactNode }) => <><circle className={c} cx="23" cy="80" r="20" />{children}</>;

const ART: Record<string, ReactNode> = {
  slinger: <>
    <Body c="o" /><path className="l" d="M34 66L62 104" /><Head c="c2" />
    <path className="k" d="M32 41 Q28 20 50 20 Q72 20 68 41 Q60 30 50 31 Q40 30 32 41Z" /><path className="r" d="M32 33 Q50 24 68 33 L68 39 Q50 30 32 39Z" />
    <path className="ln" d="M82 70 Q100 44 88 16M82 70 Q72 40 82 16" /><path className="n" d="M76 14h17l-4 8h-9z" /><circle className="s" cx="84" cy="10" r="7" />
    <circle className="c2" cx="82" cy="71" r="6" />
  </>,
  longbowman: <>
    <Body c="g" /><Hood c="g" /><Head y={45} r={14} />
    <path className="lw" d="M80 6 Q108 52 80 98" /><path className="l thin" d="M80 6L68 54L80 98" />
    <path className="l" d="M66 54H100" /><path className="s" d="M96 48l10 6-10 6z" /><path className="p" d="M62 49h9l4 5-4 5h-9l4-5z" />
    <path className="n" d="M22 104L34 66L40 68L30 104Z" />
  </>,
  drummer: <>
    <Body c="b" /><Head /><path className="r" d="M30 36 Q31 14 50 14 Q69 14 70 36Z" /><path className="p" d="M29 32h42v7H29z" /><path className="y" d="M50 14l-4-10h8z" />
    <path className="lp" d="M30 66L70 100M70 66L30 100" />
    <path className="r" d="M24 78V98Q50 112 76 98V78Z" /><path className="lp thin" d="M27 84l8 15 9-13 7 16 8-16 8 13 7-15" /><ellipse className="p" cx="50" cy="78" rx="26" ry="8" />
    <path className="lw" d="M14 58L42 76M86 58L58 76" /><circle className="w" cx="43" cy="77" r="3" /><circle className="w" cx="57" cy="77" r="3" />
  </>,
  "net-fighter": <>
    <Body c="c2" /><path className="ln" d="M32 66L66 104" /><Head c="c2" /><path className="k" d="M32 40 Q30 19 50 20 Q70 19 68 40 Q58 28 50 31 Q42 28 32 40Z" />
    <path className="s" d="M58 62 Q78 58 84 82 L68 84 Q66 72 56 68Z" />
    <Pole x={90} top={26} /><path className="ls" d="M80 4V18Q80 27 90 27Q100 27 100 18V4M90 1V27" />
    <path className="p" d="M2 58L36 64L32 102H4Z" /><path className="l thin" d="M11 60L10 102M20 61L18 102M29 63L26 102M3 70L35 74M3 82L34 85M4 93L33 95" />
  </>,
  "zulu-warrior": <>
    <Body c="c4" /><path className="p" d="M30 65 Q50 80 70 65 L74 74 Q50 92 26 74Z" /><path className="l thin" d="M34 69l-3 8M42 73l-2 8M50 74v9M58 73l2 8M66 69l3 8" />
    <Head c="c4" /><path className="p" d="M32 34 Q50 23 68 34 L69 42 Q50 31 31 42Z" /><path className="r" d="M50 27 Q38 10 50-4 Q62 10 50 27Z" />
    <Pole top={22} /><path className="s" d="M87-2 Q96 12 89 26h-4Q78 12 87-2Z" />
    <ellipse className="p" cx="22" cy="74" rx="18" ry="29" /><path className="k z" d="M12 58q8-6 10 3-3 8-9 5zM27 72q9-3 8 6-6 6-10 1zM10 82q8-3 9 5-5 6-9 1z" /><path className="lw" d="M22 42V106" />
  </>,
  berserker: <>
    <Body c="n" /><circle className="n" cx="29" cy="20" r="9" /><circle className="n" cx="71" cy="20" r="9" /><circle className="o z" cx="29" cy="20" r="4" /><circle className="o z" cx="71" cy="20" r="4" />
    <Hood c="n" /><Head y={47} r={14} /><path className="p" d="M36 36l4 8 4-8 3 7 3-7 3 7 3-7 4 8 4-8z" />
    <circle className="y" cx="42" cy="26" r="3" /><circle className="y" cx="58" cy="26" r="3" /><ellipse className="k z" cx="50" cy="31" rx="5" ry="3" />
    <path className="r" d="M36 50 Q36 78 50 82 Q64 78 64 50 Q57 58 50 55 Q43 58 36 50Z" />
    <Pole x={88} top={36} /><path className="s" d="M88 38 Q104 34 104 56 Q96 50 88 54ZM88 38 Q74 34 74 56 Q80 50 88 54Z" />
    <Pole x={12} top={50} /><path className="s" d="M12 52 Q-4 48-4 70 Q4 64 12 68Z" />
  </>,
  druid: <>
    <Body c="p" /><Hood c="p" /><Head y={44} r={14} />
    <path className="s" d="M36 48 Q36 86 50 98 Q64 86 64 48 Q57 57 50 54 Q43 57 36 48Z" />
    <path className="g" d="M30 32q8-8 10 1-6 5-10-1zM40 26q9-7 10 2-7 5-10-2zM51 28q2-9 10-2-3 7-10 2zM60 33q2-9 10-1-3 7-10 1z" />
    <Pole x={88} top={28} /><path className="s" d="M74 24 Q66 22 68 14 Q72 6 80 9 Q86-2 96 4 Q106 6 104 16 Q104 25 96 24Z" /><path className="lb" d="M76 29l-3 9M98 29l-3 9M104 26l-3 9" />
  </>,
  squire: <>
    <Body c="b" /><path className="y" d="M44 62h12l-6 12z" /><Head y={44} />
    <path className="n" d="M30 50 Q24 18 50 18 Q76 18 70 50 L63 50 V38 H37 V50Z" /><path className="l thin" d="M46 53q4 3 8 0" />
    <Sword x={86} /><circle className="c1" cx="86" cy="80" r="6.500" />
  </>,
  shieldmaiden: <>
    <Body c="g" /><path className="y" d="M31 40 Q18 62 26 84 L36 82 Q31 62 40 48ZM69 40 Q82 62 74 84 L64 82 Q69 62 60 48Z" /><path className="r" d="M25 76l11-2 1 6-11 2zM75 76l-11-2-1 6 11 2z" />
    <Head y={43} /><path className="y" d="M31 46 Q26 19 50 19 Q74 19 69 46 Q62 32 50 32 Q38 32 31 46Z" /><path className="s" d="M31 33 Q50 23 69 33 L69 38 Q50 28 31 38Z" />
    <Pole x={90} top={26} /><path className="s" d="M90 2L97 18L90 30L83 18Z" />
    <circle className="b" cx="50" cy="86" r="22" /><path className="lp" d="M50 64V108M28 86H72" /><circle className="s" cx="50" cy="86" r="7" />
  </>,
  cavalier: <>
    <path className="n" d="M32 36 Q16 74 32 84 Q42 70 40 44ZM68 36 Q84 74 68 84 Q58 70 60 44Z" />
    <Body c="r" /><path className="p" d="M26 72 Q36 60 50 64 Q64 60 74 72 L66 84 L50 74 L34 84Z" /><Head />
    <path className="n" d="M39 50q6-5 11 0 5-5 11 0-6 5-11 2-5 3-11-2zM47 56h6l-3 8z" />
    <path className="k" d="M34 30 Q32 8 50 8 Q68 8 66 30Z" /><path className="y" d="M34 23h32v6H34z" /><ellipse className="k" cx="50" cy="31" rx="34" ry="6.500" />
    <path className="p" d="M60 24 Q72-10 102 6 Q90 8 92 20 Q82 16 80 28 Q70 22 60 24Z" />
    <path className="ls" d="M80 100L98 36" /><path className="y" d="M74 88 Q84 78 94 92 Q84 98 74 88Z" />
  </>,
  hoplite: <>
    <path className="r" d="M22 34 Q28-8 50-6 Q72-8 78 34 Q68 12 50 12 Q32 12 22 34Z" />
    <Body c="o" /><circle className="k" cx="50" cy="42" r="17" /><path className="y" d="M29 64 Q26 18 50 18 Q74 18 71 64 L57 66 V48 L66 42 V38 H53 V54 H47 V38 H34 V42 L43 48 V66Z" />
    <circle className="p z" cx="42" cy="42" r="2" /><circle className="p z" cx="58" cy="42" r="2" />
    <Pole top={20} /><path className="s" d="M87-4L94 14L87 26L80 14Z" />
    <Round c="b"><circle className="lp" cx="23" cy="80" r="14" /><path className="p" d="M12 86L23 70L34 86H28L23 79L18 86Z" /></Round>
  </>,
  centurion: <>
    <Body c="r" /><path className="s" d="M28 70 Q50 60 72 70 L74 80 Q50 70 26 80ZM25 84 Q50 74 75 84 L76 94 Q50 84 24 94Z" />
    <path className="r" d="M18 28 Q22-6 50-6 Q78-6 82 28 L70 28 Q66 14 50 14 Q34 14 30 28Z" /><path className="l thin" d="M28 12l7 7M38 2l4 12M50-2v13M62 2l-4 12M72 12l-7 7" />
    <Head c="c2" /><path className="s" d="M31 40 Q29 17 50 17 Q71 17 69 40 L68 60 L60 54 V38 H40 V54 L32 60Z" /><path className="y" d="M31 34h38v5H31z" />
    <Sword x={90} /><rect className="r" x="4" y="58" width="34" height="48" rx="6" /><path className="ly" d="M21 58V72M21 88V106M4 80H12M30 80H38" /><circle className="y" cx="21" cy="80" r="8" />
  </>,
  knight: <>
    <Body c="p" /><path className="r z" d="M46 66h8v38h-8z" /><path className="r z" d="M30 78h40v8H30z" />
    <path className="s" d="M31 20 Q50 12 69 20 V56 L50 68 L31 56Z" /><path className="k z" d="M35 36h30v6H35z" /><path className="y" d="M47 17h6v48h-6z" />
    <path className="k z" d="M38 48h2v3h-2zM42 52h2v3h-2zM60 48h2v3h-2zM56 52h2v3h-2z" />
    <Sword x={88} /><path className="r" d="M4 60H40V80 Q40 98 22 106 Q4 98 4 80Z" /><path className="p z" d="M19 62h6v40h-6z" /><path className="p z" d="M6 74h32v6H6z" />
  </>,
  "war-elephant": <>
    <path className="w" d="M30 6h9v5h7V6h8v5h7V6h9v26H30z" /><path className="l thin" d="M30 19h40" />
    <path className="s" d="M34 40 Q2 22-2 54 Q0 84 34 76ZM66 40 Q98 22 102 54 Q100 84 66 76Z" />
    <path className="s" d="M28 44 Q30 26 50 26 Q70 26 72 44 Q74 66 62 74 Q62 96 66 106 H48 Q40 92 40 74 Q26 66 28 44Z" />
    <path className="p" d="M34 72 Q28 88 12 86 Q22 100 42 84ZM66 72 Q72 88 88 86 Q78 100 60 84Z" />
    <path className="r" d="M34 30 Q50 22 66 30 L50 58Z" /><circle className="y" cx="50" cy="38" r="4.500" />
    <circle className="k z" cx="36" cy="54" r="3" /><circle className="k z" cx="64" cy="54" r="3" /><path className="l thin" d="M46 82h16M46 90h17" />
  </>,
  peasant: <>
    <Body c="n" /><path className="o" d="M36 64L50 82L64 64Z" /><Head /><path className="y" d="M34 30 Q34 10 50 10 Q66 10 66 30Z" /><ellipse className="y" cx="50" cy="31" rx="34" ry="8" /><path className="l thin" d="M22 32h10M68 32h10M40 18l4 6M58 16l-3 7" />
    <path className="ly" d="M54 53L68 58" /><Pole x={90} top={28} /><path className="ls" d="M80 4V20Q80 29 90 29Q100 29 100 20V4M90 3V29" />
  </>,
  pikeman: <>
    <path className="lw" d="M4 106L88 2" /><path className="s" d="M100-10L94 10L82 4Z" />
    <Body c="b" /><path className="s" d="M32 66 Q50 58 68 66 L66 92 L50 100 L34 92Z" /><path className="l thin" d="M50 62V99" />
    <Head y={44} /><path className="s" d="M18 38 Q34 28 50 30 Q66 28 82 38 Q76 24 66 18 Q60 6 50 4 Q40 6 34 18 Q24 24 18 38Z" /><path className="l thin" d="M50 4V29" />
    <circle className="c1" cx="20" cy="86" r="7" />
  </>,
  herald: <>
    <Body c="r" /><path className="y" d="M50 61 Q18 61 18 104 H50Z" /><path className="l thin" d="M50 61V104" />
    <Head /><path className="b" d="M28 34 Q26 12 54 13 Q82 14 74 32 Q50 24 28 34Z" /><path className="p" d="M66 18 Q78-8 92 0 Q86 14 72 24Z" />
    <path className="y" d="M54 50L92 36 Q100 34 104 26 V62 Q100 54 92 53L56 57Z" /><path className="b" d="M66 53L90 49V80L78 73L66 82Z" /><path className="y" d="M78 58l3 5 5 .5-4 3.500 1 5-5-3-5 3 1-5-3-3.500 4-.5z" />
  </>,
  king: <>
    <Body c="r" /><path className="p" d="M20 80 Q28 60 50 62 Q72 60 80 80 L78 92 Q50 74 22 92Z" /><path className="k z" d="M30 74l3 6h-4zM42 69l2 6h-4zM58 69l2 6h-4zM70 74l1 6h-4z" />
    <Head y={43} /><path className="p" d="M32 46 Q30 78 50 86 Q70 78 68 46 Q60 57 50 54 Q40 57 32 46Z" /><path className="l thin" d="M44 61q6 4 12 0" />
    <path className="y" d="M31 34L25 6L39 18L50 0L61 18L75 6L69 34 Q50 28 31 34Z" /><circle className="r" cx="50" cy="22" r="4" /><circle className="b" cx="37" cy="25" r="3" /><circle className="b" cx="63" cy="25" r="3" />
    <Pole x={90} top={40} c="y" /><circle className="r" cx="90" cy="32" r="9" /><path className="y" d="M87 10h6v5h5v5h-5v5h-6v-5h-5v-5h5z" />
  </>,
  landsknecht: <>
    <Body c="y" /><path className="r z" d="M27 76l6-9 1 37h-9zM42 64h6v40h-6zM54 64h6v40h-6zM68 68l6 9 2 27h-9z" />
    <Head y={44} /><path className="n" d="M38 53q6-5 12-1 6-4 12 1-6 5-12 2-6 3-12-2z" />
    <path className="p" d="M40 20 Q18 6 28-6 Q42 0 48 18Z" /><path className="b" d="M48 18 Q40-8 54-8 Q62 4 56 18Z" /><path className="g" d="M58 18 Q64-6 78-2 Q78 12 64 22Z" />
    <path className="r" d="M16 32 Q26 14 50 17 Q74 14 84 32 Q66 38 50 34 Q34 38 16 32Z" />
    <path className="s" d="M86 10L91-4L96 10V66H86Z" /><path className="s" d="M80 56L86 50V62ZM102 56L96 50V62Z" /><path className="y" d="M76 66h30v6H76z" /><rect className="n" x="88" y="72" width="6" height="24" rx="2" />
  </>,
  samurai: <>
    <Body c="r" /><path className="l thin" d="M30 74h40M27 84h46M24 94h52" /><path className="y" d="M46 64h8v40h-8z" />
    <path className="k" d="M16 58L30 30H70L84 58L68 64H32Z" /><Head c="c3" y={46} r={14} /><path className="k" d="M37 52q13-6 26 0l-3 9H40z" />
    <path className="k" d="M26 38 Q28 14 50 14 Q72 14 74 38 Q50 28 26 38Z" /><path className="y" d="M36 24 Q22 4 32-8 Q34 10 50 16 Q66 10 68-8 Q78 4 64 24 Q50 32 36 24Z" />
    <path className="ls" d="M82 80 Q100 46 94 6" /><path className="y" d="M74 76l16 6-2 5-16-6z" /><path className="lk" d="M80 86L74 102" />
  </>,
  crossbowman: <>
    <Body c="g" /><Head /><path className="s" d="M32 32 Q32 12 50 12 Q68 12 68 32Z" /><ellipse className="s" cx="50" cy="33" rx="30" ry="7" />
    <rect className="w" x="45" y="62" width="10" height="44" rx="2" /><path className="ln" d="M8 80 Q50 50 92 80" /><path className="l thin" d="M8 80L50 92L92 80" />
    <path className="ls" d="M50 90V56" /><path className="s" d="M50 46l6 12H44z" /><circle className="c1" cx="50" cy="98" r="6" />
  </>,
  shinobi: <>
    <path className="lk" d="M14 26L34 56" /><path className="y" d="M20 40l10-6 3 5-10 6z" />
    <Body c="d" /><path className="l" d="M34 66L62 104M66 66L38 104" /><Hood c="d" /><path className="c3" d="M34 38 Q50 32 66 38 V50 Q50 55 34 50Z" /><Eyes y={44} gap={7} /><path className="l thin" d="M38 38l8 3M62 38l-8 3" />
    <path className="r" d="M29 26 Q50 17 71 26 L72 33 Q50 24 28 33ZM71 27L90 18L84 28L92 34L72 33Z" />
    <path className="s" d="M88 54L93 68L107 73L93 78L88 92L83 78L69 73L83 68Z" /><circle className="k z" cx="88" cy="73" r="3" />
  </>,
  "jaguar-warrior": <>
    <Body c="a" /><path className="k z" d="M30 78q5-4 7 1-3 5-7-1zM60 72q6-3 7 2-4 4-7-2zM44 90q5-4 7 1-3 5-7-1zM66 90q5-4 7 1-3 5-7-1z" />
    <circle className="a" cx="30" cy="16" r="8" /><circle className="a" cx="70" cy="16" r="8" /><Hood c="a" /><Head c="c3" y={49} r={14} /><path className="p" d="M35 38l4 8 4-8zM57 38l4 8 4-8z" />
    <path className="k z" d="M33 28q4-4 6 0-3 4-6 0zM61 28q3-4 6 0-3 4-6 0zM29 46q3-4 5 0-2 5-5 0zM66 46q3-4 5 0-2 5-5 0z" /><circle className="g" cx="42" cy="25" r="3.500" /><circle className="g" cx="58" cy="25" r="3.500" /><path className="k z" d="M45 31h10l-5 5z" />
    <path className="k" d="M78 14l6-4v48l-6-4 4-5-4-6 4-6-4-6 4-6zM104 14l-6-4v48l6-4-4-5 4-6-4-6 4-6-4-6z" /><rect className="w" x="83" y="6" width="16" height="56" rx="3" /><rect className="w" x="88" y="62" width="6" height="34" />
    <Round c="g"><circle className="p" cx="23" cy="80" r="14" /><circle className="r" cx="23" cy="80" r="8" /></Round>
  </>,
  cannoneer: <>
    <Body c="b" /><Head c="c2" y={36} /><path className="r" d="M32 32 Q32 14 50 14 Q68 14 68 32 Q50 24 32 32ZM67 26L82 20L80 32Z" /><path className="k" d="M42 45q8-4 16 0-2 6-8 6t-8-6z" />
    <circle className="p" cx="6" cy="62" r="9" /><circle className="p" cx="0" cy="76" r="8" /><circle className="p" cx="14" cy="50" r="6" />
    <path className="k" d="M12 64L74 70 Q86 74 82 88 L74 94 L12 88Z" /><path className="k" d="M8 60h9v32H8z" /><path className="ly" d="M30 67v22M54 69v23" />
    <circle className="w" cx="56" cy="92" r="16" /><path className="l" d="M56 76V108M40 92H72M45 81L67 103M67 81L45 103" /><circle className="y" cx="56" cy="92" r="4" />
    <path className="lw" d="M90 50L80 70" /><path className="y" d="M92 34l3 8 8 1-6 6 2 8-7-4-7 4 2-8-6-6 8-1z" />
  </>,
  "steppe-archer": <>
    <Body c="g" /><path className="y" d="M36 63L68 104H78L46 62Z" /><Head c="c3" y={44} /><path className="k" d="M36 54q8-6 14-2 6-4 14 2l2 7-9-5-7 1-7-1-9 5z" />
    <path className="r" d="M31 34 Q36 14 50-2 Q64 14 69 34Z" /><path className="n" d="M26 36 Q50 22 74 36 L73 45 Q50 32 27 45Z" /><circle className="y" cx="50" cy="-2" r="4" />
    <path className="lw" d="M76 6 Q92 10 90 26 Q88 36 98 52 Q88 68 90 78 Q92 94 76 98" /><path className="l thin" d="M76 6L66 52L76 98" /><path className="l" d="M62 52H102" /><path className="s" d="M98 46l10 6-10 6z" />
  </>,
  quartermaster: <>
    <Body c="n" /><Head c="c4" /><path className="g" d="M28 34 Q30 14 52 16 Q76 16 74 33 Q50 25 28 34Z" /><path className="l thin" d="M44 51q6 4 12 0" />
    <path className="p" d="M4 62L38 58L42 92L8 96Z" /><path className="l thin" d="M11 70l22-3M12 78l22-3M13 86l16-2" /><path className="p" d="M36 74 Q50 48 60 50 Q58 64 38 80Z" />
    <path className="o" d="M54 106 Q46 82 66 76 L60 66 H84 L78 76 Q100 82 92 106Z" /><path className="n" d="M64 73h16v5H64z" /><circle className="y" cx="73" cy="92" r="8" />
  </>,
  paymaster: <>
    <Body c="d" /><path className="n" d="M34 62 Q50 76 66 62 L70 72 Q50 88 30 72Z" /><Head />
    <circle className="l thin" cx="43" cy="43" r="6" /><circle className="l thin" cx="57" cy="43" r="6" /><path className="n" d="M42 53q8-3 16 0-2 5-8 5t-8-5z" />
    <path className="d" d="M24 32 Q24 14 50 15 Q76 14 76 32 Q50 26 24 32Z" /><path className="r" d="M60 20 Q70-6 88 0 Q84 14 68 24Z" />
    <path className="w" d="M14 70L20 58H80L86 70Z" /><path className="y" d="M18 84q2-12 12-10 4-8 13-3 7-6 14 0 9-4 13 4 10-2 12 9z" /><path className="w" d="M14 82H86V106H14Z" /><path className="y" d="M43 80h14v14H43z" /><path className="k z" d="M48 84h4v6h-4z" />
  </>,
  "camp-cook": <>
    <Body c="p" /><path className="r" d="M34 62 Q50 72 66 62 L62 74 H38Z" /><Head c="c1" /><path className="n" d="M38 52q6-4 12 0 6-4 12 0-5 5-12 2-7 3-12-2z" />
    <path className="p" d="M32 34 Q18 26 28 14 Q36 6 44 10 Q52 0 62 8 Q76 6 76 20 Q76 30 68 34Z" /><path className="l thin" d="M40 34V22M50 34V20M60 34V22" />
    <path className="ls" d="M90 26L78 84" /><path className="s" d="M80 12a11 11 0 1 0 21 5z" />
    <path className="k" d="M10 76H64V92 Q62 108 37 108 Q12 108 10 92Z" /><ellipse className="a" cx="37" cy="76" rx="27" ry="7" /><path className="l thin" d="M22 64q-5-6 0-12M34 62q-5-6 0-12" />
  </>,
  viking: <>
    <Body c="n" /><path className="s" d="M26 70 Q50 56 74 70 L78 84 Q50 70 22 84Z" /><Head y={44} />
    <path className="r" d="M32 46 Q28 74 42 80 L46 98 H54 L58 80 Q72 74 68 46 Q60 57 50 54 Q40 57 32 46Z" /><path className="y" d="M44 84h12v6H44z" />
    <path className="s" d="M30 40 Q28 14 50 8 Q72 14 70 40 L56 38 L53 53 H47 L44 38Z" /><path className="y" d="M30 34 Q50 26 70 34 L70 40 Q50 32 30 40Z" />
    <Pole x={86} top={22} /><path className="s" d="M84 24 Q98 22 104 10 Q110 34 104 52 Q96 42 84 42Z" />
    <Round c="p"><path className="b z" d="M23 60a20 20 0 0 1 20 20H23zM23 100a20 20 0 0 1-20-20h20z" /><circle className="l" cx="23" cy="80" r="20" /><circle className="s" cx="23" cy="80" r="6.500" /></Round>
  </>,
  privateer: <>
    <path className="k" d="M32 40 Q22 62 30 72 L40 66 V44ZM68 40 Q78 62 70 72 L60 66 V44Z" /><Body c="b" /><path className="p" d="M40 62h20l-4 42H44z" /><path className="y z" d="M34 74h5v5h-5zM33 86h5v5h-5zM61 74h5v5h-5zM62 86h5v5h-5z" />
    <Head c="c2" /><path className="k" d="M51 38h13v10q-7 5-13 0zM33 34l32 6-1 3-32-5z" /><path className="k" d="M42 55q8-3 16 0-3 7-8 7t-8-7z" />
    <path className="k" d="M14 36 Q22 8 50 12 Q78 8 86 36 Q50 20 14 36Z" /><path className="ly" d="M15 35 Q50 19 85 35" /><circle className="p" cx="50" cy="19" r="4" />
    <path className="s" d="M84 72 Q102 48 94 10 Q82 34 78 68Z" /><path className="y" d="M72 70 Q82 62 94 76 Q84 84 72 70Z" /><path className="ln" d="M82 78L78 92" />
  </>,
};

/** For anyone still waiting for a picture. */
export const Unknown = () => <>
  <path className="mystery" d="M8 108Q10 72 36 66Q26 56 26 38Q26 12 50 12Q74 12 74 38Q74 56 64 66Q90 72 92 108Z" />
  <path className="query" d="M40 34Q40 24 50 24Q60 24 60 33Q60 39 54 42Q50 44 50 50M50 59V60" />
</>;

export function WarriorArt({ id, className = "" }: { id: string; className?: string }) {
  const src = portrait(warrior(id).lookalike ?? id);
  // The name is always printed beside the picture, so the picture itself stays silent to screen readers.
  if (src) return <img className={`art ${className}`} src={src} alt="" draggable={false} />;
  return (
    <svg className={`art ${className}`} viewBox="-8 -10 118 116" aria-hidden="true" data-kind={warrior(id).kind}>
      {ART[id] ?? <Unknown />}
    </svg>
  );
}
