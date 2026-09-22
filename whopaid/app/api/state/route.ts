import { NextResponse } from "next/server";
import { heartbeat, liveState } from "@/lib/db";

export const dynamic = "force-dynamic";

// El navegador llama aquí cada pocos segundos: cuenta al visitante y devuelve el ranking en vivo.
export async function POST(req: Request) {
  const { vid } = await req.json().catch(() => ({} as any));
  if (typeof vid === "string") await heartbeat(vid).catch(() => {});
  return NextResponse.json(await liveState(), { headers: { "cache-control": "no-store" } });
}
export async function GET() {
  return NextResponse.json(await liveState(), { headers: { "cache-control": "no-store" } });
}
