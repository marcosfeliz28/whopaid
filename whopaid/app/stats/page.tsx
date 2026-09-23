import type { Metadata } from "next";
import sql, { ensureSchema } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Public stats — WhoPaidMost.com", description: "Live numbers for WhoPaidMost.com. Nothing hidden." };

const usd = (c: number) => "$" + Math.round(c / 100).toLocaleString("en-US");

export default async function Stats() {
  await ensureSchema();
  const [t] = await sql`select
    (select coalesce(sum(amount_cents),0)::int from payments where status='paid') as paid,
    (select count(*)::int from payments where status='paid') as n,
    (select coalesce(max(amount_cents),0)::int from payments where status='paid') as biggest,
    (select count(*)::int from entries where hidden=false and total_cents>0) as businesses,
    (select count(distinct country)::int from entries where hidden=false and country is not null) as countries,
    (select coalesce(sum(clicks),0)::int from entries where hidden=false) as clicks,
    (select count(*)::int from visitors) as visitors,
    (select count(*)::int from reigns) as kings,
    (select min(created_at) from payments where status='paid') as since`;
  const days = await sql`select to_char(date_trunc('day', created_at at time zone 'America/New_York'), 'Mon DD') as d,
      count(*)::int as n, sum(amount_cents)::int as c from payments where status='paid'
      group by 1, date_trunc('day', created_at at time zone 'America/New_York') order by date_trunc('day', created_at at time zone 'America/New_York') desc limit 30`;
  const avg = t.n ? Math.round(t.paid / t.n) : 0;
  const tiles: [string, string][] = [
    [usd(t.paid), "Total paid"], [String(t.n), "Payments"], [usd(avg), "Average payment"], [usd(t.biggest), "Biggest payment"],
    [String(t.businesses), "Businesses listed"], [String(t.countries), "Countries"], [t.clicks.toLocaleString("en-US"), "Clicks sent"],
    [t.visitors.toLocaleString("en-US"), "Visitors"], [String(t.kings), "Kings so far"],
    [String(t.since ? Math.max(1, Math.ceil((Date.now() - new Date(t.since).getTime()) / 864e5)) : 0), "Days live"],
  ];
  return (
    <div className="wrap">
      <header className="top"><h1><a href="/">WhoPaidMost<span>.com</span></a></h1><nav className="nav"><a href="/">← Board</a><a href="/payments">Ledger</a></nav></header>
      <h2 className="pageh">Public stats</h2>
      <p className="sub">Live numbers straight from the database{t.since ? <>, since {new Date(t.since).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</> : null}. Nothing hidden.</p>
      <div className="stats sgrid">{tiles.map(([n, l]) => <div className="stat" key={l}><div className="n">{n}</div><div className="l">{l}</div></div>)}</div>
      <h3 className="bh">By day</h3>
      <table className="ledger"><thead><tr><th>Day</th><th>Payments</th><th>Paid</th></tr></thead>
        <tbody>{days.map((d: any) => <tr key={d.d}><td>{d.d}</td><td>{d.n}</td><td><b>{usd(d.c)}</b></td></tr>)}</tbody></table>
      <p className="note" style={{ marginTop: 16 }}>Developers: the board is available as JSON at <a href="/api/v1/board">/api/v1/board</a>.</p>
    </div>
  );
}
