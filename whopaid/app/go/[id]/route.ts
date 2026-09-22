import { NextResponse } from "next/server";
import sql, { ensureSchema } from "@/lib/db";

export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  await ensureSchema();
  const { id } = await ctx.params;
  const [e] = await sql`update entries set clicks = clicks + 1 where id=${Number(id)} returning url`;
  return NextResponse.redirect(e?.url || process.env.SITE_URL!, 302);
}
