import { useLayoutEffect, useState } from "react";
import type { Warrior } from "@/game/types";

/** The same things in a new order, each order as likely as any other. */
export function shuffled<T>(list: readonly T[], random: () => number = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** A new order, with a favourite kept at the front so it's never lost in the shuffle. */
export const shuffledAfter = <T,>(first: T | undefined, list: readonly T[]): T[] =>
  first !== undefined && list.includes(first) ? [first, ...shuffled(list.filter((x) => x !== first))] : shuffled(list);

/**
 * A new order each time a page opens, which then stays put until it's opened again. The server can't
 * know what the browser will roll, so the first render uses the usual order and this swaps it before you see it.
 */
export function useShuffled<T>(list: readonly T[]): readonly T[] {
  const [order, setOrder] = useState(list);
  useLayoutEffect(() => setOrder(shuffled(list)), [list]);
  return order;
}

/** Heroes first, then everyone else by cost. Whatever order they arrive in is kept inside each group. */
export function grouped(items: readonly Warrior[]): { title: string; items: Warrior[] }[] {
  const costs = [...new Set(items.filter((c) => !c.legendary).map((c) => c.cost))].sort((a, b) => a - b);
  return [
    { title: "Legendary heroes", items: items.filter((c) => c.legendary) },
    ...costs.map((cost) => ({ title: `${cost} coin`, items: items.filter((c) => !c.legendary && c.cost === cost) })),
  ].filter((g) => g.items.length);
}
