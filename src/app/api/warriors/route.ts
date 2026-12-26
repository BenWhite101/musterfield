import { NextResponse, type NextRequest } from "next/server";
import { WARRIORS } from "@/game/warriors";
import { KINDS } from "@/components/bits";

/** GET /api/warriors?kind=deep&limit=5&offset=0 */
export function GET(request: NextRequest) {
  const { searchParams: q, origin } = request.nextUrl;
  const kind = q.get("kind");
  if (kind && !KINDS.some((k) => k === kind))
    return NextResponse.json({ error: `kind must be one of: ${KINDS.join(", ")}` }, { status: 400 });

  const whole = (name: string, fallback: number) => {
    const n = Number(q.get(name) ?? fallback);
    return Number.isInteger(n) && n >= 0 ? n : fallback;
  };
  const limit = whole("limit", 20);
  const offset = whole("offset", 0);
  const matches = WARRIORS.filter((c) => !kind || c.kind === kind);
  return NextResponse.json({
    count: matches.length,
    results: matches.slice(offset, offset + limit).map(({ id, name }) => ({ id, name, url: `${origin}/api/warriors/${id}` })),
  });
}
