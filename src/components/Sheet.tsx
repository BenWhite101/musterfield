"use client";
import { useEffect, useRef, type ReactNode } from "react";

/** The panel that slides up to tell you about one card, with a way to step through the rest. */
export function Sheet({ title, at, className = "", onClose, onStep, children }: {
  title: string;
  /** Which card is showing. The panel goes back to the top when this changes. */
  at: string;
  className?: string;
  onClose: () => void;
  onStep?: (by: 1 | -1) => void;
  children: ReactNode;
}) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  useEffect(() => { box.current?.scrollTo(0, 0); }, [at]);

  return (
    <dialog ref={box} className={`pick bio ${className}`} aria-labelledby="bio-title" onClose={onClose}
      onClick={(e) => { if (e.target === box.current) box.current.close(); }}
      onKeyDown={(e) => { if (e.key === "ArrowRight") onStep?.(1); else if (e.key === "ArrowLeft") onStep?.(-1); }}>
      <div className="inside">
        <header>
          <h2 id="bio-title" aria-live="polite">{title}</h2>
          <button className="btn small" onClick={() => box.current?.close()}>Close</button>
        </header>
        {children}
        {onStep && (
          <nav aria-label="Other cards">
            <button className="btn" onClick={() => onStep(-1)}>Previous</button>
            <button className="btn" onClick={() => onStep(1)}>Next</button>
          </nav>
        )}
      </div>
    </dialog>
  );
}
