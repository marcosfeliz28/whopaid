import sql, { ensureSchema } from "@/lib/db";
import AdminActions from "./AdminActions";

export const dynamic = "force-dynamic";

// La contraseña la pide middleware.ts (usuario: cualquiera, contraseña: ADMIN_PASSWORD).
export default async function Admin() {
  await ensureSchema();
  const pending = await sql`select p.*, e.name as entry_name from payments p left join entries e on e.id=p.entry_id where p.status='pending' order by p.created_at desc`;
  const entries = await sql`select id, name, url, total_cents, clicks, hidden from entries order by total_cents desc limit 200`;
  const [tot] = await sql`select coalesce(sum(amount_cents),0)::int as paid, count(*)::int as n from payments where status='paid'`;

  return (
    <div className="wrap">
      <h1>Admin</h1>
      <p>Paid: ${(tot.paid / 100).toLocaleString()} in {tot.n} payments.</p>
      <h2>Pending Zelle ({pending.length})</h2>
      <table><thead><tr><th>Ref</th><th>Amount</th><th>For</th><th>Email</th><th>When</th><th></th></tr></thead><tbody>
        {pending.map((p: any) => <tr key={p.id}>
          <td>{p.reference}</td><td>${p.amount_cents / 100}</td>
          <td>{p.entry_name ? `+ ${p.entry_name}` : <>{p.pending_name}<br /><small>{p.pending_url}</small></>}</td>
          <td>{p.payer_email}</td><td>{new Date(p.created_at).toLocaleString()}</td>
          <td><AdminActions id={p.id} kind="payment" /></td>
        </tr>)}
      </tbody></table>
      <h2>Entries</h2>
      <table><thead><tr><th>#</th><th>Name</th><th>Total</th><th>Clicks</th><th></th></tr></thead><tbody>
        {entries.map((e: any) => <tr key={e.id} style={{ opacity: e.hidden ? .4 : 1 }}>
          <td>{e.id}</td><td>{e.name}<br /><small>{e.url}</small></td><td>${e.total_cents / 100}</td><td>{e.clicks}</td>
          <td><AdminActions id={e.id} kind="entry" hidden={e.hidden} /></td>
        </tr>)}
      </tbody></table>
    </div>
  );
}
