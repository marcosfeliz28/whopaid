import { NextResponse } from "next/server";
import { liveState } from "@/lib/db";

export const dynamic = "force-dynamic";

// API pública (solo lectura) para que otros sitios y directorios muestren el tablero.
export async function GET() {
  const s = await liveState();
  const site = process.env.SITE_URL || "https://whopaidmost.com";
  const body = {
    site, updated: s.now, slots: s.slots,
    totals: { paid_usd: s.stats.total / 100, payments_24h: s.stats.bids24, clicks_sent: s.stats.clicks },
    king: s.entries[0] ? { name: s.entries[0].name, emoji: s.entries[0].emoji, paid_usd: s.entries[0].total / 100, since: s.king?.since ?? null } : null,
    price_to_take_1_usd: s.entries[0] ? s.entries[0].total / 100 + 1 : 1,
    board: s.entries.map((e, i) => ({ rank: i + 1, name: e.name, emoji: e.emoji, website: e.host, category: e.category, country: e.country,
      paid_usd: e.total / 100, clicks: e.clicks, page: `${site}/e/${e.id}` })),
  };
  return NextResponse.json(body, { headers: { "access-control-allow-origin": "*", "cache-control": "public, max-age=30" } });
}
