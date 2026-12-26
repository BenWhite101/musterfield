/** One-file build of the game, for sharing without a server. Run: npm run standalone */
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Game } from "@/components/Game";
import { KINDS } from "@/components/bits";
import { Gallery } from "@/components/Gallery";
import { Pantheon } from "@/components/Pantheon";
import { WARRIORS, KIND_RULE } from "@/game/warriors";
import type { Kind } from "@/game/types";

function App() {
  const [gallery, setGallery] = useState(false);
  const [kind, setKind] = useState<Kind | "legendary" | "gods" | null>(null);
  if (!gallery) return <Game warriors={() => <button className="btn" onClick={() => { setGallery(true); scrollTo(0, 0); }}>Warriors</button>} />;
  const filters = <>
      <button className="btn" onClick={() => setGallery(false)}>Back to the game</button>
      <button className="btn" aria-pressed={!kind} onClick={() => setKind(null)}>All</button>
      {KINDS.map((k) => <button key={k} className="btn" aria-pressed={kind === k} onClick={() => setKind(k)}>{KIND_RULE[k].label}</button>)}
      <button className="btn" aria-pressed={kind === "legendary"} onClick={() => setKind("legendary")}>Legendary</button>
  <button className="btn" aria-pressed={kind === "gods"} onClick={() => setKind("gods")}>Gods</button>
    </>;
  if (kind === "gods") return <Pantheon filters={filters} />;
  return <Gallery filters={filters} items={WARRIORS.filter((c) => !kind || (kind === "legendary" ? c.legendary : c.kind === kind))} />;
}

createRoot(document.getElementById("root")!).render(<App />);
