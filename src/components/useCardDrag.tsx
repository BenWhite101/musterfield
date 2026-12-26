"use client";
import { useRef, useState, type PointerEvent } from "react";

interface Options {
  canDrag: (card: string) => boolean;
  onTake: (card: string) => void;
  /** The open space under the card, or null when it isn't over one. */
  onHover: (cell: number | null) => void;
  onDrop: (card: string, cell: number) => void;
  onCancel: () => void;
}

/** On touch the card floats above your finger, so you can see where it's going. */
const LIFT = 46;

/**
 * Drag with pointer events, so mouse, touch and pen share one path.
 * The card follows the pointer by writing to its style directly. React only hears about it
 * when the space underneath changes, which keeps dragging smooth.
 */
export function useCardDrag({ canDrag, onTake, onHover, onDrop, onCancel }: Options) {
  const [dragging, setDragging] = useState<string | null>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const live = useRef({ id: -1, card: "", x: 0, y: 0, active: false, over: null as number | null });
  const swallowClick = useRef(false);

  const place = (e: PointerEvent) => {
    const y = e.clientY - (e.pointerType === "mouse" ? 0 : LIFT);
    if (ghost.current) ghost.current.style.translate = `${e.clientX}px ${y}px`;
    const space = document.elementFromPoint(e.clientX, y)?.closest<HTMLElement>("[data-open]");
    const over = space ? Number(space.dataset.cell) : null;
    if (over !== live.current.over) {
      live.current.over = over;
      ghost.current?.classList.toggle("over", over !== null);
      onHover(over);
    }
  };

  const stop = () => {
    live.current = { ...live.current, id: -1, active: false, over: null };
    setDragging(null);
  };

  const handlers = (card: string) => ({
    onPointerDown(e: PointerEvent<HTMLElement>) {
      swallowClick.current = false;
      if (e.button !== 0 || !canDrag(card)) return;
      live.current = { id: e.pointerId, card, x: e.clientX, y: e.clientY, active: false, over: null };
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const d = live.current;
      if (e.pointerId !== d.id) return;
      if (!d.active) {
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        // Sideways on touch scrolls the hand, so there only an upward pull picks up a card.
        const pulled = e.pointerType === "mouse" ? Math.hypot(dx, dy) > 5 : dy < -7;
        if (!pulled) return;
        d.active = true;
        swallowClick.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(card);
        onTake(card);
      }
      place(e);
    },
    onPointerUp(e: PointerEvent<HTMLElement>) {
      const { id, active, over } = live.current;
      if (e.pointerId !== id) return;
      stop();
      if (!active) return;
      if (over !== null) onDrop(card, over);
      else onCancel();
    },
    onPointerCancel(e: PointerEvent<HTMLElement>) {
      const { id, active } = live.current;
      if (e.pointerId !== id) return;
      stop();
      if (active) onCancel();
    },
    /** Letting go of a drag also fires a click. This stops it re-selecting the card. */
    onClickCapture(e: { stopPropagation(): void; preventDefault(): void }) {
      if (!swallowClick.current) return;
      swallowClick.current = false;
      e.stopPropagation();
      e.preventDefault();
    },
  });

  /** Puts the card under the pointer the moment it appears. */
  const attach = (el: HTMLDivElement | null) => {
    ghost.current = el;
    if (el) el.style.translate ||= `${live.current.x}px ${live.current.y - LIFT}px`;
  };

  return { dragging, attach, handlers };
}
