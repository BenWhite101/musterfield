"use client";
import { useEffect, useEffectEvent, useRef } from "react";
import type { GameAction, Ground } from "@/game/types";
import { god } from "@/game/gods";
import { CardFace, type Deal } from "./bits";
import { Relic } from "./Pantheon";

const middle = (selector: string) => {
  const r = document.querySelector(selector)!.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, width: r.width, height: r.height };
};

/** Carries the rival's card from their score to its space, pausing on the way so you can read it. */
export function Flyer({ move, name, ground, deal, patron, onDone }: { move: Exclude<GameAction, { type: "CHOOSE_GOD" | "SKIRMISH" }>; /** The god being called on, if this is one. */ patron?: string | null; name: string; ground: Ground; deal: Deal; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const done = useEffectEvent(onDone);

  useEffect(() => {
    const el = ref.current!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = middle(".score .rival");
    const grid = middle(".grid");
    const at = (p: { x: number; y: number }, scale: number, opacity = 1) =>
      ({ transform: `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${scale})`, opacity });

    let frames: Keyframe[];
    let duration: number;
    if (move.type === "PASS") {
      [duration, frames] = [1000, [at(grid, still ? 1 : 0.7, 0), { ...at(grid, 1), offset: 0.2 }, { ...at(grid, 1), offset: 0.8 }, at(grid, 1, 0)]];
    } else if (move.type === "INVOKE") {
      // A god doesn't travel to the field. They appear over it, long enough to see who it is.
      [duration, frames] = [1900, [at(grid, still ? 1 : 0.5, 0), { ...at(grid, 1), offset: 0.18 }, { ...at(grid, 1.03), offset: 0.78 }, at(grid, still ? 1 : 1.5, 0)]];
    } else {
      const end = middle(`[data-cell="${move.cell}"]`);
      // Wait on the far side of the board, so the space it's heading for stays visible.
      const hold = {
        x: grid.x + grid.width * (end.x > grid.x ? -0.25 : 0.25),
        y: grid.y + grid.height * (end.y > grid.y ? -0.2 : 0.2),
      };
      [duration, frames] = still
        ? [1000, [at(hold, 1.4), at(hold, 1.4)]]
        : [1000, [
            { ...at(start, 0.3, 0), easing: "cubic-bezier(.2,.8,.3,1)" },
            { ...at(hold, 1.5), offset: 0.24 },
            { ...at(hold, 1.5), offset: 0.62, easing: "cubic-bezier(.5,0,.3,1)" },
            at(end, end.width / el.offsetWidth),
          ]];
    }
    const fstrength = el.animate(frames, { duration, fill: "both" });
    fstrength.onfinish = () => done();
    // A tap anywhere hurries it along.
    const hurry = () => fstrength.finish();
    addEventListener("pointerdown", hurry);
    return () => {
      removeEventListener("pointerdown", hurry);
      fstrength.onfinish = null;
      fstrength.cancel();
    };
  }, [move]);

  return (
    <div ref={ref} className={`flyer ${move.type === "INVOKE" ? "summon" : ""}`} aria-hidden="true">
      {move.type === "PASS" ? <b>{name} passes</b> : move.type === "INVOKE" ? patron && <Relic god={god(patron)} awake /> : <CardFace id={move.card} ground={ground} {...deal} />}
    </div>
  );
}
