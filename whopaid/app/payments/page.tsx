import type { Metadata } from "next";
import sql, { ensureSchema } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Payment ledger — WhoPaidMost.com", description: "Every payment on WhoPaidMost.com, public." };

const usd = (c: number) => "$" + (c / 100).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const day = (d: Date) => new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) + " ET";

// Libro público: cada pago confirmado (sin correos ni datos de tarjeta)
export default async function Ledger() {
  await ensureSchema();
  const rows = await sql`select p.id, p.amount_cents, p.method, p.created_at, p.reference, e.id as eid, e.name, e.emoji, e.hidden
    from payments p join entries e on e.id = p.entry_id where p.status = 'paid' order by p.created_at desc limit 500`;
  const [t] = await sql`select coalesce(sum(amount_cents),0)::int as total, count(*)::int as n from payments where status = 'paid'`;
  return (
    <div className="wrap">
      <header className="top"><h1><a href="/">WhoPaidMost<span>.com</span></a></h1><nav className="nav"><a href="/">← Board</a><a href="/faq">FAQ</a></nav></header>
      <h2 className="pageh">Payment ledger</h2>
      <p className="sub">Every confirmed payment, public. <b>{t.n}</b> payments · <b>{usd(t.total)}</b> total. Card payments are verified by Stripe before they appear here; Zelle payments after we match the bank transfer.</p>
      <table className="ledger">
        <thead><tr><th>When</th><th>Business</th><th>Amount</th><th>Via</th><th>Receipt ID</th></tr></thead>
        <tbody>
          {rows.map((r: any) => (
            <tr key={r.id}>
              <td>{day(r.created_at)}</td>
              <td>{r.hidden ? <em>removed listing</em> : <a href={`/e/${r.eid}`}>{r.emoji} {r.name}</a>}</td>
              <td><b>{usd(r.amount_cents)}</b></td>
              <td>{r.method === "stripe" ? "Card · Stripe" : "Zelle"}</td>
              <td className="mono">…{String(r.reference || "").slice(-6)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note" style={{ marginTop: 16 }}>Payer names, emails and card details are never shown. Questions: <a href="mailto:pay@whopaidmost.com">pay@whopaidmost.com</a></p>
    </div>
  );
}
