import Stripe from "stripe";
import { NextResponse } from "next/server";
import { cleanName, cleanUrl, cleanTagline } from "@/lib/db";
import { freeSlots, SPONSOR_CENTS } from "@/lib/sponsors";
import { isEmoji } from "@/lib/emojis";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

// Crea la suscripción mensual de patrocinador en Stripe Checkout
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const name = cleanName(body.name), url = cleanUrl(body.url), tagline = cleanTagline(body.tagline) ?? "";
  const emoji = isEmoji(body.emoji) ? String(body.emoji) : "";
  if (!name || !url) return NextResponse.json({ error: "Name (2+ chars) and a valid https:// link are required." }, { status: 400 });
  if (!body.agree) return NextResponse.json({ error: "Tick the box to accept the terms." }, { status: 400 });
  if ((await freeSlots()) === 0) return NextResponse.json({ error: "Both sponsor spots are taken. Email pay@whopaidmost.com to join the waitlist." }, { status: 409 });
  const site = process.env.SITE_URL!;
  const meta = { kind: "sponsor", name, url, tagline: tagline.slice(0, 120), emoji };
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: SPONSOR_CENTS, recurring: { interval: "month" },
      product_data: { name: `WhoPaidMost.com — sponsor spot: ${name}` } } }],
    metadata: meta,
    subscription_data: { metadata: meta },
    custom_text: { submit: { message: "Monthly sponsor spot. Cancel anytime; it stays up until the end of the paid month. No refunds." } },
    success_url: `${site}/sponsor?ok=1`,
    cancel_url: `${site}/sponsor`,
  });
  return NextResponse.json({ url: session.url });
}
