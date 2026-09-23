import Stripe from "stripe";
import { NextResponse } from "next/server";
import sql, { ensureSchema, cleanName, cleanUrl, cleanCategory, cleanTagline, emojiFree, MIN_CENTS, SLOTS } from "@/lib/db";
import { isEmoji } from "@/lib/emojis";
import { isCountry } from "@/lib/countries";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function POST(req: Request) {
  await ensureSchema();
  const body = await req.json().catch(() => ({}));
  const amountCents = Math.round(Number(body.amount) * 100);
  const entryId = body.entryId ? Number(body.entryId) : null;
  const name = entryId ? null : cleanName(body.name);
  const url = entryId ? null : cleanUrl(body.url);
  const category = entryId ? "" : cleanCategory(body.category);
  const tagline = entryId ? "" : (cleanTagline(body.tagline) ?? "");
  const emoji = !entryId && isEmoji(body.emoji) ? String(body.emoji) : "";
  if (emoji && !(await emojiFree(emoji)))
    return NextResponse.json({ error: `${emoji} was just taken. Pick another emoji.` }, { status: 400 });

  if (!Number.isFinite(amountCents) || amountCents < MIN_CENTS || amountCents > 5_000_000)
    return NextResponse.json({ error: "Minimum is $1 (max $50,000)." }, { status: 400 });
  if (!entryId && (!name || !url))
    return NextResponse.json({ error: "Name (2+ chars) and a valid https:// link are required." }, { status: 400 });

  if (!entryId) {
    const rows = await sql`select total_cents from entries where hidden=false and total_cents>0 order by total_cents desc offset ${SLOTS - 1} limit 1`;
    if (rows.length && amountCents <= rows[0].total_cents)
      return NextResponse.json({ error: `Board is full. You need at least $${(rows[0].total_cents / 100 + 1).toFixed(0)} to enter.` }, { status: 400 });
  }

  const site = process.env.SITE_URL!;
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [{
      price_data: {
        currency: "usd",
        unit_amount: amountCents,
        product_data: { name: entryId ? "WhoPaidMost.com — add to listing" : `WhoPaidMost.com — listing: ${name}` },
      },
      quantity: 1,
    }],
    metadata: { entryId: entryId ? String(entryId) : "", name: name ?? "", url: url ?? "", category, tagline, emoji, country: !entryId && isCountry(body.country) ? String(body.country) : "" },
    custom_text: { submit: { message: "Sponsored listing. Non-refundable. Your rank changes when others pay more." } },
    success_url: `${site}/success?sid={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site}/#bid`,
  });
  return NextResponse.json({ url: session.url });
}
