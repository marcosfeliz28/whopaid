import Stripe from "stripe";
import sql, { ensureSchema } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Success({ searchParams }: { searchParams: Promise<{ sid?: string }> }) {
  const { sid } = await searchParams;
  await ensureSchema();
  let name = "Your business", pos: number | null = null, amount = 0, entryId: number | null = null;
  if (sid) {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
    const s = await stripe.checkout.sessions.retrieve(sid).catch(() => null);
    if (s) {
      amount = (s.amount_total || 0) / 100;
      const [p] = await sql`select entry_id from payments where reference=${s.id} and status='paid'`;
      if (p) {
        const [e] = await sql`select name, (select count(*)+1 from entries x where x.hidden=false and x.total_cents > entries.total_cents)::int as pos from entries where id=${p.entry_id}`;
        if (e) { name = e.name; pos = e.pos; entryId = p.entry_id; }
      } else if (s.metadata?.name) name = s.metadata.name;
    }
  }
  const site = process.env.SITE_URL || "https://whopaidmost.com";
  const link = entryId ? `${site}/e/${entryId}` : site;
  // Si tomó el #1, el mensaje para compartir nombra al rey destronado
  let dethroned: string | null = null;
  if (pos === 1 && entryId) {
    const [prev] = await sql`select name, emoji from reigns where entry_id is distinct from ${entryId} order by id desc limit 1`;
    if (prev) dethroned = `${prev.emoji ?? ""} ${prev.name}`.trim();
  }
  const text = encodeURIComponent(dethroned
    ? `👑 ${name} just dethroned ${dethroned} on WhoPaidMost.com with $${amount}. Your move. ${link}`
    : `${name} just paid $${amount} to be #${pos ?? "?"} on WhoPaidMost.com — pay more than #1 and you're #1. ${link}`);
  return (
    <div className="wrap prose">
      <h1>{dethroned ? "👑 You're the new king." : pos ? `You're #${pos}.` : "Payment received."}</h1>
      {dethroned && <p>You dethroned <b>{dethroned}</b>. Tell the world before they take it back.</p>}
      <p>{pos ? "Now tell people before someone pays more than you." : "Your spot appears within a few seconds. Refresh the board."}</p>
      <p style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <a className="btn" href={`https://x.com/intent/tweet?text=${text}`} target="_blank" rel="noopener">Share on X</a>
        <a className="btn" href={`https://wa.me/?text=${text}`} target="_blank" rel="noopener">WhatsApp</a>
        {entryId && <a className="btn gold" href={`/e/${entryId}`}>See your page</a>}
        <a className="btn" style={{ background: "transparent", color: "var(--ink)" }} href="/">Back to the board</a>
      </p>
    </div>
  );
}
