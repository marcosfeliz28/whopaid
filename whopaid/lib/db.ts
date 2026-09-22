import postgres from "postgres";

export const SLOTS = 10;
export const MIN_CENTS = 100; // $1

const local = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL || "");
const sql = postgres(process.env.DATABASE_URL!, { ssl: local ? false : "require", max: 5 });
export default sql;

let ready: Promise<void> | null = null;
export function ensureSchema() {
  if (!ready) {
    ready = (async () => {
      await sql`create table if not exists entries (
        id serial primary key,
        name text not null,
        url text not null,
        total_cents integer not null default 0,
        clicks integer not null default 0,
        last_bid_at timestamptz not null default now(),
        created_at timestamptz not null default now(),
        hidden boolean not null default false
      )`;
      await sql`create table if not exists payments (
        id serial primary key,
        entry_id integer references entries(id),
        amount_cents integer not null,
        method text not null,            -- 'stripe' | 'zelle'
        status text not null,            -- 'paid' | 'pending' | 'rejected'
        reference text,                  -- stripe session id o código Zelle
        payer_email text,
        pending_name text,
        pending_url text,
        created_at timestamptz not null default now()
      )`;
      await sql`create unique index if not exists payments_reference_idx on payments(reference)`;
    })();
  }
  return ready;
}

export type Entry = {
  id: number; name: string; url: string; total_cents: number;
  clicks: number; last_bid_at: Date;
};

export async function board(): Promise<Entry[]> {
  await ensureSchema();
  return sql<Entry[]>`select id, name, url, total_cents, clicks, last_bid_at
    from entries where hidden = false and total_cents > 0
    order by total_cents desc, last_bid_at asc limit ${SLOTS}`;
}

export async function stats() {
  await ensureSchema();
  const [t] = await sql`select coalesce(sum(total_cents),0)::int as total,
    (select count(*)::int from payments where status='paid' and created_at > now() - interval '24 hours') as bids24
    from entries where hidden = false`;
  return t as { total: number; bids24: number };
}

/** Aplica un pago confirmado: crea la entrada o suma al total. Idempotente por reference. */
export async function applyPayment(p: {
  entryId?: number | null; name?: string; url?: string; amountCents: number;
  method: "stripe" | "zelle"; reference: string; email?: string | null;
}) {
  await ensureSchema();
  return sql.begin(async (tx) => {
    const dup = await tx`select id from payments where reference = ${p.reference} and status = 'paid'`;
    if (dup.length) return null;
    let id = p.entryId ?? null;
    if (id) {
      await tx`update entries set total_cents = total_cents + ${p.amountCents}, last_bid_at = now() where id = ${id}`;
    } else {
      const [row] = await tx`insert into entries (name, url, total_cents) values (${p.name!}, ${p.url!}, ${p.amountCents}) returning id`;
      id = row.id;
    }
    await tx`insert into payments (entry_id, amount_cents, method, status, reference, payer_email)
      values (${id}, ${p.amountCents}, ${p.method}, 'paid', ${p.reference}, ${p.email ?? null})
      on conflict (reference) do update set status = 'paid', entry_id = ${id}`;
    return id;
  });
}

export function cleanUrl(u: string) {
  try {
    const x = new URL(u.trim());
    if (!/^https?:$/.test(x.protocol)) return null;
    return x.toString().slice(0, 300);
  } catch { return null; }
}
export function cleanName(n: string) {
  const s = (n || "").trim().replace(/\s+/g, " ").slice(0, 40);
  return s.length >= 2 ? s : null;
}
