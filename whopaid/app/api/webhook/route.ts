import Stripe from "stripe";
import { NextResponse } from "next/server";
import { applyPayment } from "@/lib/db";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function POST(req: Request) {
  const sig = req.headers.get("stripe-signature") || "";
  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(raw, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (e: any) {
    return NextResponse.json({ error: `Bad signature: ${e.message}` }, { status: 400 });
  }
  if (event.type === "checkout.session.completed") {
    const s = event.data.object as Stripe.Checkout.Session;
    if (s.payment_status === "paid") {
      const m = s.metadata || {};
      await applyPayment({
        entryId: m.entryId ? Number(m.entryId) : null,
        name: m.name, url: m.url,
        amountCents: s.amount_total || 0,
        method: "stripe",
        reference: s.id,
        email: s.customer_details?.email ?? null,
        category: m.category || null, tagline: m.tagline || null,
      });
    }
  }
  return NextResponse.json({ received: true });
}
