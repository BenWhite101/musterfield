"use client";
import { useState, type ReactNode } from "react";
import { KIND_RULE, roleOf, skillText, WARRIORS, weatherText } from "@/game/warriors";
import type { Warrior } from "@/game/types";
import { WarriorArt } from "./art";
import { CardFace, KeepsAt, look, ReachMap, reachWords, Role } from "./bits";
import { grouped, useShuffled } from "./order";
import { Sheet } from "./Sheet";
import { sound } from "./sound";

/** Every warrior as a card, in groups that never move, though who's where inside them changes each time. Tap one to read about them. */
export function Gallery({ items: wanted, filters }: { items: readonly Warrior[]; filters: ReactNode }) {
  // Everyone is shuffled once, so switching filters doesn't move anybody.
  // Matched by id, because anything sent from a Server Component arrives as a copy.
  const ids = new Set(wanted.map((c) => c.id));
  const groups = grouped(useShuffled(WARRIORS).filter((c) => ids.has(c.id)));
  const items = groups.flatMap((g) => g.items);
  const [open, setOpen] = useState<number | null>(null);
  const show = (i: number) => { setOpen(i); sound("pick"); };
  const shown = open === null ? undefined : items[open];
  return (
    <main className="gallery">
      <h1>Warriors</h1>
      <div className="filters">{filters}</div>
      {groups.map((g) => (
        <section key={g.title} className="group" aria-label={g.title}>
          {groups.length > 1 && <h2>{g.title}</h2>}
          <ul>
            {g.items.map((c) => (
              <li key={c.id}>
                <button aria-haspopup="dialog" aria-label={`${c.full ?? c.name}, ${c.strength} strength, costs ${c.cost} coin`} onClick={() => show(items.indexOf(c))}>
                  <CardFace id={c.id} ground="fair" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {shown && open !== null && (
        <About warrior={shown} onClose={() => setOpen(null)}
          // Goes round, so there is always someone either side.
          onStep={items.length > 1 ? (by) => show((open + by + items.length) % items.length) : undefined} />
      )}
    </main>
  );
}

function About({ warrior: c, onClose, onStep }: { warrior: Warrior; onClose: () => void; onStep?: (by: 1 | -1) => void }) {
  const role = roleOf(c);
  return (
    <Sheet title={c.full ?? c.name} at={c.id} onClose={onClose} onStep={onStep}>
      <div className={`portrait ${look(c)}`}>
        <WarriorArt key={c.id} id={c.id} />
        {c.legendary && <span className="rank">Legendary</span>}
      </div>
      <dl className="facts">
        <div><dt>Strength</dt><dd><span className="strength">{c.strength}</span></dd></div>
        <div><dt>Cost</dt><dd><span className="cost">{c.cost}</span></dd></div>
        <div><dt>Type</dt><dd>{KIND_RULE[c.kind].label}</dd></div>
      </dl>
      <section>
        <h3>Skill <Role role={role} /></h3>
        <p>{skillText(c) ?? (c.duel ? null : "No special skill, just strength.")} <KeepsAt warrior={c} /></p>
      </section>
      <section className="where">
        <ReachMap reach={c.reach} />
        <div>
          <h3>Reach</h3>
          <p>{reachWords(c.reach)}. You can play more warriors on those spaces.</p>
        </div>
      </section>
      <section>
        <h3>In Weather mode</h3>
        <p>{weatherText(c)}</p>
      </section>
      <p className="lore">{c.lore}</p>
    </Sheet>
  );
}
