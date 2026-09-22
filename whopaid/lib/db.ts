import postgres from "postgres";

export const SLOTS = 100;
export const MIN_CENTS = 100; // $1
import { CATEGORIES, catLabel } from "./categories";
export { CATEGORIES, catLabel };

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
      // Feed en vivo: cada pago confirmado genera un evento
      await sql`create table if not exists events (
        id serial primary key,
        entry_id integer references entries(id),
        name text not null,
        amount_cents integer not null,
        rank_after integer,
        kind text not null,              -- 'new' | 'topup'
        created_at timestamptz not null default now()
      )`;
      // Valores sueltos (quién es el rey y desde cuándo)
      await sql`create table if not exists kv (k text primary key, v jsonb not null)`;
      // Visitantes reales (id anónimo del navegador)
      await sql`create table if not exists visitors (
        id text primary key,
        first_seen timestamptz not null default now(),
        last_seen timestamptz not null default now()
      )`;
      await sql`create index if not exists visitors_last_seen_idx on visitors(last_seen)`;
      // Categoría y frase corta de cada negocio
      await sql`alter table entries add column if not exists category text not null default 'other'`;
      await sql`alter table entries add column if not exists tagline text`;
      await sql`alter table payments add column if not exists pending_category text`;
      await sql`alter table payments add column if not exists pending_tagline text`;
      // Rellena el feed con los pagos que ya existían
      const [{ n }] = await sql`select count(*)::int as n from events`;
      if (n === 0) {
        await sql`insert into events (entry_id, name, amount_cents, rank_after, kind, created_at)
          select p.entry_id, e.name, p.amount_cents, null, 'new', p.created_at
          from payments p join entries e on e.id = p.entry_id
          where p.status = 'paid' order by p.created_at`;
      }
    })().catch((e) => { ready = null; throw e; });
  }
  return ready;
}

export type Entry = {
  id: number; name: string; url: string; total_cents: number;
  clicks: number; last_bid_at: Date; category: string; tagline: string | null;
};

export async function board(limit = SLOTS): Promise<Entry[]> {
  await ensureSchema();
  return sql<Entry[]>`select id, name, url, total_cents, clicks, last_bid_at, category, tagline
    from entries where hidden = false and total_cents > 0
    order by total_cents desc, last_bid_at asc limit ${limit}`;
}

export async function stats() {
  await ensureSchema();
  const [t] = await sql`select coalesce(sum(total_cents),0)::int as total,
    (select count(*)::int from payments where status='paid' and created_at > now() - interval '24 hours') as bids24,
    (select coalesce(max(amount_cents),0)::int from payments where status='paid') as biggest
    from entries where hidden = false`;
  return t as { total: number; bids24: number; biggest: number };
}

const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };

export type LiveState = {
  slots: number;
  now: string;
  entries: { id: number; name: string; host: string; total: number; clicks: number; last: string; category: string; tagline: string | null }[];
  stats: { total: number; bids24: number; biggest: number; watching: number; visitors: number };
  king: { id: number; since: string } | null;
  events: { id: number; entryId: number | null; name: string; amount: number; rank: number | null; kind: string; at: string }[];
};

/** Todo lo que la página necesita para pintarse (se consulta cada pocos segundos). */
export async function liveState(): Promise<LiveState> {
  await ensureSchema();
  const [rows, s, ev, [vis], kv] = await Promise.all([
    board(),
    stats(),
    sql`select id, entry_id, name, amount_cents, rank_after, kind, created_at from events order by id desc limit 12`,
    sql`select count(*) filter (where last_seen > now() - interval '40 seconds')::int as watching, count(*)::int as visitors from visitors`,
    sql`select v from kv where k = 'king'`,
  ]);
  let king: { id: number; since: string } | null = (kv[0]?.v as any) ?? null;
  const top = rows[0];
  if (top && (!king || king.id !== top.id)) {
    // Si el rey cambió por algo que no fue un pago (p. ej. se ocultó una entrada), se corrige aquí
    king = { id: top.id, since: new Date(top.last_bid_at).toISOString() };
    await sql`insert into kv (k, v) values ('king', ${sql.json(king)}) on conflict (k) do update set v = excluded.v`;
  }
  if (!top) king = null;
  return {
    slots: SLOTS,
    now: new Date().toISOString(),
    entries: rows.map((r) => ({ id: r.id, name: r.name, host: host(r.url), total: r.total_cents, clicks: r.clicks, last: new Date(r.last_bid_at).toISOString(), category: r.category || "other", tagline: r.tagline })),
    stats: { ...s, watching: Math.max(1, vis.watching), visitors: vis.visitors },
    king,
    events: ev.map((e: any) => ({ id: e.id, entryId: e.entry_id, name: e.name, amount: e.amount_cents, rank: e.rank_after, kind: e.kind, at: new Date(e.created_at).toISOString() })),
  };
}

export async function heartbeat(vid: string) {
  if (!/^[a-z0-9-]{8,64}$/i.test(vid)) return;
  await ensureSchema();
  await sql`insert into visitors (id) values (${vid}) on conflict (id) do update set last_seen = now()`;
}

type Alert = { entryId: number; email: string; name: string; newRank: number; byName: string; toPassCents: number; droppedOff: boolean };

/** Aplica un pago confirmado: crea la entrada o suma al total. Idempotente por reference. */
export async function applyPayment(p: {
  entryId?: number | null; name?: string; url?: string; amountCents: number;
  method: "stripe" | "zelle"; reference: string; email?: string | null;
  category?: string | null; tagline?: string | null;
}) {
  await ensureSchema();
  const out = await sql.begin(async (tx) => {
    const dup = await tx`select id from payments where reference = ${p.reference} and status = 'paid'`;
    if (dup.length) return null;
    let id = p.entryId ?? null;
    let kind: "new" | "topup" = "topup";
    if (id) {
      await tx`update entries set total_cents = total_cents + ${p.amountCents}, last_bid_at = now() where id = ${id}`;
    } else {
      const [row] = await tx`insert into entries (name, url, total_cents, category, tagline)
        values (${p.name!}, ${p.url!}, ${p.amountCents}, ${cleanCategory(p.category)}, ${cleanTagline(p.tagline)}) returning id`;
      id = row.id; kind = "new";
    }
    await tx`insert into payments (entry_id, amount_cents, method, status, reference, payer_email)
      values (${id}, ${p.amountCents}, ${p.method}, 'paid', ${p.reference}, ${p.email ?? null})
      on conflict (reference) do update set status = 'paid', entry_id = ${id}`;

    // Ranking después del pago
    const ranked = await tx`select id, name, total_cents from entries where hidden = false and total_cents > 0
      order by total_cents desc, last_bid_at asc limit ${SLOTS + 1}`;
    const idx = ranked.findIndex((r: any) => r.id === id);
    const rank = idx >= 0 ? idx + 1 : null;
    const me = idx >= 0 ? ranked[idx] : null;
    await tx`insert into events (entry_id, name, amount_cents, rank_after, kind)
      select id, name, ${p.amountCents}, ${rank}, ${kind} from entries where id = ${id}`;

    // Rey
    const [kv] = await tx`select v from kv where k = 'king'`;
    const oldKing = (kv?.v as any)?.id ?? null;
    if (ranked[0] && ranked[0].id !== oldKing) {
      await tx`insert into kv (k, v) values ('king', ${tx.json({ id: ranked[0].id, since: new Date().toISOString() })})
        on conflict (k) do update set v = excluded.v`;
    }

    // A quién avisar: el que quedó justo debajo (lo acabas de pasar) y el que se cayó del top
    const targets: { id: number; name: string; total: number; rank: number; dropped: boolean }[] = [];
    if (idx >= 0 && ranked[idx + 1] && idx + 1 < SLOTS) {
      const b = ranked[idx + 1];
      targets.push({ id: b.id, name: b.name, total: b.total_cents, rank: idx + 2, dropped: false });
    }
    if (kind === "new" && ranked.length > SLOTS) {
      const b = ranked[SLOTS];
      if (b.id !== id) targets.push({ id: b.id, name: b.name, total: b.total_cents, rank: SLOTS + 1, dropped: true });
    }
    const alerts: Alert[] = [];
    for (const t of targets) {
      if (t.id === id) continue;
      const [em] = await tx`select payer_email from payments where entry_id = ${t.id} and status = 'paid' and payer_email is not null order by created_at desc limit 1`;
      if (!em?.payer_email || !me) continue;
      alerts.push({ entryId: t.id, email: em.payer_email, name: t.name, newRank: t.rank, byName: me.name,
        toPassCents: me.total_cents - t.total + 100, droppedOff: t.dropped });
    }
    return { id, alerts };
  });
  if (out?.alerts?.length) await Promise.all(out.alerts.map(sendOutbidEmail)).catch(() => {});
  return out?.id ?? null;
}

/** Correo "te pasaron". Solo se envía si RESEND_API_KEY está configurada en Vercel. */
async function sendOutbidEmail(a: Alert) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return;
  const site = process.env.SITE_URL || "https://whopaidmost.com";
  const usd = "$" + Math.round(a.toPassCents / 100).toLocaleString("en-US");
  const link = `${site}/?entry=${a.entryId}&amount=${Math.round(a.toPassCents / 100)}#bid`;
  const subject = a.droppedOff
    ? `${a.name} just got pushed off WhoPaidMost.com`
    : `${a.byName} just passed ${a.name}. You're #${a.newRank} now.`;
  const html = `<div style="font-family:ui-monospace,Menlo,monospace;font-size:15px;line-height:1.5;color:#000">
    <p><b>${esc(a.byName)}</b> just paid to get ahead of <b>${esc(a.name)}</b> on WhoPaidMost.com.</p>
    <p>${a.droppedOff ? "You are no longer on the board." : `You are now <b>#${a.newRank}</b>.`}</p>
    <p><a href="${link}" style="display:inline-block;background:#000;color:#fff;padding:10px 16px;text-decoration:none;font-weight:700">Take it back for ${usd}</a></p>
    <p style="color:#666;font-size:12px">You get this because you paid for a listing. Reply "stop" and we'll stop.</p></div>`;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 5000);
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST", signal: ctl.signal,
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ from: process.env.ALERT_FROM || "WhoPaidMost.com <alerts@whopaidmost.com>", to: [a.email], reply_to: "report@whopaidmost.com", subject, html }),
    });
  } finally { clearTimeout(t); }
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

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
export function cleanCategory(c?: string | null) {
  return CATEGORIES.some((x) => x.id === c) ? (c as string) : "other";
}
export function cleanTagline(t?: string | null) {
  const s = (t || "").trim().replace(/\s+/g, " ").slice(0, 70);
  return s.length ? s : null;
}

/** Página de detalle de un negocio: datos, puesto, puesto en su categoría e historial. */
export async function entryDetail(id: number) {
  await ensureSchema();
  const [e] = await sql`select id, name, url, total_cents, clicks, last_bid_at, created_at, category, tagline, hidden from entries where id = ${id}`;
  if (!e || e.hidden) return null;
  const [r] = await sql`select
      (select count(*) from entries x where x.hidden = false and x.total_cents > 0
        and (x.total_cents > ${e.total_cents} or (x.total_cents = ${e.total_cents} and x.last_bid_at < ${e.last_bid_at})))::int + 1 as rank,
      (select count(*) from entries x where x.hidden = false and x.total_cents > 0 and x.category = ${e.category}
        and (x.total_cents > ${e.total_cents} or (x.total_cents = ${e.total_cents} and x.last_bid_at < ${e.last_bid_at})))::int + 1 as cat_rank`;
  const [above] = await sql`select id, name, total_cents from entries where hidden = false and total_cents > 0
      and (total_cents > ${e.total_cents} or (total_cents = ${e.total_cents} and last_bid_at < ${e.last_bid_at}))
      order by total_cents asc, last_bid_at desc limit 1`;
  const history = await sql`select amount_cents, rank_after, kind, created_at from events where entry_id = ${id} order by id desc limit 50`;
  return {
    id: e.id as number, name: e.name as string, url: e.url as string, host: host(e.url),
    total: e.total_cents as number, clicks: e.clicks as number, category: (e.category || "other") as string,
    tagline: e.tagline as string | null, created: new Date(e.created_at).toISOString(), last: new Date(e.last_bid_at).toISOString(),
    rank: r.rank as number, catRank: r.cat_rank as number, onBoard: r.rank <= SLOTS,
    above: above ? { id: above.id as number, name: above.name as string, toPass: above.total_cents - e.total_cents + 100 } : null,
    history: history.map((h: any) => ({ amount: h.amount_cents as number, rank: h.rank_after as number | null, kind: h.kind as string, at: new Date(h.created_at).toISOString() })),
  };
}
