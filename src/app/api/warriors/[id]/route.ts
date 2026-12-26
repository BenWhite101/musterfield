import { NextResponse } from "next/server";
import { duelText, findWarrior, skillText, weatherText } from "@/game/warriors";

/** GET /api/warriors/druid */
export async function GET(_: Request, { params }: RouteContext<"/api/warriors/[id]">) {
  const { id } = await params;
  const found = findWarrior(id);
  if (!found) return NextResponse.json({ error: `No warrior called "${id}"` }, { status: 404 });
  return NextResponse.json({ ...found, abilityText: [skillText(found), duelText(found)].filter(Boolean).join(" "), weatherText: weatherText(found) });
}
