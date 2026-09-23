import { NextResponse } from "next/server";
import sql, { ensureSchema, cleanName, cleanUrl, cleanCategory, cleanTagline, MIN_CENTS } from "@/lib/db";
import { isEmoji } from "@/lib/emojis";
import { isCountry } from "@/lib/countries";

// El cliente declara un pago Zelle; queda 'pending' hasta que lo apruebes en /admin.
export async function POST(req: Request) {
  await ensureSchema();
  const body = await req.json().catch(() => ({}));
  const amountCents = Math.round(Number(body.amount) * 100);
  const entryId = body.entryId ? Number(body.entryId) : null;
  const name = entryId ? null : cleanName(body.name);
  const url = entryId ? null : cleanUrl(body.url);
  const category = entryId ? null : cleanCategory(body.category);
  const tagline = entryId ? null : cleanTagline(body.tagline);
  const emoji = !entryId && isEmoji(body.emoji) ? String(body.emoji) : null;
  const email = String(body.email || "").trim().slice(0, 120) || null;
  if (!Number.isFinite(amountCents) || amountCents < MIN_CENTS)
    return NextResponse.json({ error: "Minimum is $1." }, { status: 400 });
  if (!entryId && (!name || !url))
    return NextResponse.json({ error: "Name and a valid https:// link are required." }, { status: 400 });
  const reference = "WP-" + Math.random().toString(36).slice(2, 8).toUpperCase();
  await sql`insert into payments (entry_id, amount_cents, method, status, reference, payer_email, pending_name, pending_url, pending_category, pending_tagline, pending_emoji, pending_country)
    values (${entryId}, ${amountCents}, 'zelle', 'pending', ${reference}, ${email}, ${name}, ${url}, ${category}, ${tagline}, ${emoji}, ${!entryId && isCountry(body.country) ? String(body.country) : null})`;
  return NextResponse.json({ reference, contact: process.env.ZELLE_CONTACT || "" });
}
