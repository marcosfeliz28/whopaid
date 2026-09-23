import Stripe from "stripe";
import { NextResponse } from "next/server";
import { applyPayment } from "@/lib/db";
import { startSponsor, extendSponsor, endSponsor } from "@/lib/sponsors";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const periodEnd = (inv: Stripe.Invoice) => new Date(((inv.lines?.data?.[0]?.period?.end) ?? Math.floor(Date.now() / 1000) + 32 * 86400) * 1000);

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
    const m = s.metadata || {};
    if (s.payment_status === "paid" && m.kind === "sponsor" && s.subscription) {
      // Patrocinador: activo 1 mes; las renovaciones llegan por invoice.paid
      const sub = typeof s.subscription === "string" ? s.subscription : s.subscription.id;
      await startSponsor({ sub, name: m.name, url: m.url, tagline: m.tagline || null, emoji: m.emoji || null,
        email: s.customer_details?.email ?? null, until: new Date(Date.now() + 31 * 86400 * 1000) });
    } else if (s.payment_status === "paid" && s.mode === "payment") {
      await applyPayment({
        entryId: m.entryId ? Number(m.entryId) : null,
        name: m.name, url: m.url,
        amountCents: s.amount_total || 0,
        method: "stripe",
        reference: s.id,
        email: s.customer_details?.email ?? null,
        category: m.category || null, tagline: m.tagline || null, emoji: m.emoji || null, country: m.country || null,
      });
    }
  } else if (event.type === "invoice.paid") {
    const inv = event.data.object as Stripe.Invoice;
    const sub = (inv as any).subscription ?? (inv as any).parent?.subscription_details?.subscription;
    if (sub) await extendSponsor(typeof sub === "string" ? sub : sub.id, periodEnd(inv));
  } else if (event.type === "customer.subscription.deleted") {
    await endSponsor((event.data.object as Stripe.Subscription).id);
  }
  return NextResponse.json({ received: true });
}
