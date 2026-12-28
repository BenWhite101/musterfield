"use client";
import { useSyncExternalStore } from "react";
import { LESSONS, type Lesson, type LessonId, type Step } from "@/game/lessons";
import { warrior } from "@/game/warriors";
import { WarriorArt } from "./art";
import { godPortrait } from "./portraits";

const KEY = "musterfield-lessons";
const listeners = new Set<() => void>();
const listen = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
let finished = "";
if (typeof window !== "undefined") {
  try { finished = localStorage.getItem(KEY) ?? ""; } catch { /* only affects the ticks */ }
}

/** Remembers a lesson as finished, for the tick beside it. */
export function finish(id: LessonId) {
  if (finished.split(",").includes(id)) return;
  finished = [finished, id].filter(Boolean).join(",");
  try { localStorage.setItem(KEY, finished); } catch { /* just for this visit */ }
  listeners.forEach((f) => f());
}
export const useFinished = () => useSyncExternalStore(listen, () => finished, () => "basics").split(",");

/** The list of lessons, from the menu. */
export function Lessons({ onBack, onStart }: { onBack: () => void; onStart: (id: LessonId) => void }) {
  const done = useFinished();
  return (
    <main className="sheet">
      <button className="btn small" onClick={onBack}>Back</button>
      <h1>Tutorial</h1>
      <p>Learn by playing, one move at a time. Each lesson takes a few minutes.</p>
      <ul className="lessons">
        {LESSONS.map((l) => (
          <li key={l.id}>
            <button className={l.id} onClick={() => onStart(l.id)}>
              {l.id === "mythology" ? <img className="art" src={godPortrait("zeus")} alt="" /> : <WarriorArt id={l.id === "basics" ? "herald" : l.id === "flags" ? "bannerman" : "druid"} />}
              <b>{l.name}{done.includes(l.id) && <em>Done</em>}</b>
              <span>{l.about}</span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}

/** What the Herald has to say, in the panel under the field. */
export function Coach({ lesson, at }: { lesson: Lesson; at: number }) {
  const step = lesson.steps[at];
  return (
    <>
      <span className="coach"><WarriorArt id="herald" /></span>
      <div>
        <p>{step?.say ?? lesson.done}</p>
        <span className="along" role="img" aria-label={`Step ${Math.min(at + 1, lesson.steps.length)} of ${lesson.steps.length}`}><i style={{ width: `${(100 * at) / lesson.steps.length}%` }} /></span>
      </div>
    </>
  );
}

/** What to do next, for the button while a step is waiting. Null when a plain Next will do. */
export function prompt(step: Step, picked: boolean, rival: string): string | null {
  if (step.rival) return `${rival} is thinking`;
  if (step.play) {
    const { name, legendary } = warrior(step.play.card);
    return picked ? "Tap the glowing space" : `Drag or tap ${legendary ? "" : "the "}${name}`;
  }
  if (step.invoke) return "Tap your god";
  if (step.inspect !== undefined) return "Tap the glowing warrior";
  return null;
}

/** The way out at the end of a lesson: on to the next one, or a match of your own. */
export function Leave({ id, onLearn, onPlay }: { id: LessonId; onLearn: (id: LessonId) => void; onPlay: () => void }) {
  const next = LESSONS[LESSONS.findIndex((l) => l.id === id) + 1];
  return (
    <div className="actions">
      {next && <button className="btn" onClick={() => onLearn(next.id)}>Next: {next.name}</button>}
      <button className="btn main" onClick={onPlay}>Play a match</button>
    </div>
  );
}
