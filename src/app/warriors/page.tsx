import type { Metadata } from "next";
import Link from "next/link";
import { KINDS } from "@/components/bits";
import { Gallery } from "@/components/Gallery";
import { Pantheon } from "@/components/Pantheon";
import { WARRIORS, KIND_RULE } from "@/game/warriors";

export const metadata: Metadata = { title: "Warriors" };

/** A Server Component. The filter lives in the URL, so it can be shared and the back button works. */
export default async function Page({ searchParams }: PageProps<"/warriors">) {
  const { kind } = await searchParams;
  const active = [...KINDS, "legendary" as const, "gods" as const].find((k) => k === kind);
  const filters = <>
      <Link className="btn" href="/">Back to the game</Link>
      <Link className="btn" href="/warriors" aria-current={!active}>All</Link>
      {KINDS.map((k) => (
        <Link key={k} className="btn" href={`/warriors?kind=${k}`} aria-current={active === k}>{KIND_RULE[k].label}</Link>
      ))}
      <Link className="btn" href="/warriors?kind=legendary" aria-current={active === "legendary"}>Legendary</Link>
      <Link className="btn" href="/warriors?kind=gods" aria-current={active === "gods"}>Gods</Link>
    </>;
  if (active === "gods") return <Pantheon filters={filters} />;
  return <Gallery filters={filters} items={WARRIORS.filter((c) => !active || (active === "legendary" ? c.legendary : c.kind === active))} />;
}
