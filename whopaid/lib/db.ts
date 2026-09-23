import postgres from "postgres";

export const SLOTS = 100;
export const MIN_CENTS = 100; // $1
import { CATEGORIES, catLabel } from "./categories";
import { EMOJIS, isEmoji } from "./emojis";
import { isCountry } from "./countries";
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
      // Historia de reyes, precio del #1 y rango antes del pago (insignia "Climber")
      await sql`create table if not exists reigns (
        id serial primary key,
        entry_id integer references entries(id),
        name text not null,
        emoji text,
        price_cents integer not null,
        started_at timestamptz not null default now(),
        ended_at timestamptz
      )`;
      await sql`alter table events add column if not exists rank_before integer`;
      await sql`alter table events add column if not exists total_after integer`;
      await sql`alter table entries add column if not exists best_rank integer`;
      // País del negocio
      await sql`alter table entries add column if not exists country text`;
      await sql`alter table payments add column if not exists pending_country text`;
      // Emoji único de por vida por negocio
      await sql`alter table entries add column if not exists emoji text`;
      await sql`alter table payments add column if not exists pending_emoji text`;
      await sql`create unique index if not exists entries_emoji_idx on entries(emoji) where emoji is not null`;
      const noEmoji = await sql`select id from entries where emoji is null order by id`;
      if (noEmoji.length) {
        const used = new Set((await sql`select emoji from entries where emoji is not null`).map((r: any) => r.emoji));
        const free = EMOJIS.filter((e) => !used.has(e));
        for (const [i, r] of noEmoji.entries()) if (free[i]) await sql`update entries set emoji = ${free[i]} where id = ${r.id} and emoji is null`;
      }
      const [{ nr }] = await sql`select count(*)::int as nr from reigns`;
      if (nr === 0) {
        const [top] = await sql`select id, name, emoji, total_cents, last_bid_at from entries where hidden = false and total_cents > 0 order by total_cents desc, last_bid_at asc limit 1`;
        if (top) {
          const [kv] = await sql`select v from kv where k = 'king'`;
          const since = (kv?.v as any)?.id === top.id ? (kv!.v as any).since : top.last_bid_at;
          await sql`insert into reigns (entry_id, name, emoji, price_cents, started_at) values (${top.id}, ${top.name}, ${top.emoji}, ${top.total_cents}, ${since})`;
        }
      }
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
  clicks: number; last_bid_at: Date; category: string; tagline: string | null; emoji: string | null; created_at: Date; country: string | null;
};

export async function board(limit = SLOTS): Promise<Entry[]> {
  await ensureSchema();
  return sql<Entry[]>`select id, name, url, total_cents, clicks, last_bid_at, category, tagline, emoji, created_at, country
    from entries where hidden = false and total_cents > 0
    order by total_cents desc, last_bid_at asc limit ${limit}`;
}

export async function stats() {
  await ensureSchema();
  const [t] = await sql`select coalesce(sum(total_cents),0)::int as total,
    (select count(*)::int from payments where status='paid' and created_at > now() - interval '24 hours') as bids24,
    (select coalesce(max(amount_cents),0)::int from payments where status='paid') as biggest,
    coalesce(sum(clicks),0)::int as clicks
    from entries where hidden = false`;
  return t as { total: number; bids24: number; biggest: number; clicks: number };
}

const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };

export type LiveState = {
  slots: number;
  now: string;
  entries: { id: number; name: string; host: string; total: number; clicks: number; last: string; category: string; tagline: string | null; emoji: string; created: string; badges: string[]; country: string | null; month: number }[];
  monthLabel: string;
  stats: { total: number; bids24: number; biggest: number; clicks: number; watching: number; visitors: number };
  king: { id: number; since: string } | null;
  events: { id: number; entryId: number | null; name: string; amount: number; rank: number | null; kind: string; at: string; emoji: string }[];
  taken: string[];
  kings: { entryId: number | null; name: string; emoji: string; price: number; start: string; end: string | null }[];
  longest: { name: string; emoji: string; ms: number; current: boolean } | null;
  topPrice: { at: string; price: number }[];
};

/** Todo lo que la página necesita para pintarse (se consulta cada pocos segundos). */
export async function liveState(): Promise<LiveState> {
  await ensureSchema();
  const [rows, s, ev, [vis], kv, tk, rg, climb, rec, tp, mo] = await Promise.all([
    board(),
    stats(),
    sql`select ev.id, ev.entry_id, ev.name, ev.amount_cents, ev.rank_after, ev.kind, ev.created_at, e.emoji from events ev left join entries e on e.id = ev.entry_id order by ev.id desc limit 12`,
    sql`select count(*) filter (where last_seen > now() - interval '40 seconds')::int as watching, count(*)::int as visitors from visitors`,
    sql`select v from kv where k = 'king'`,
    sql`select emoji from entries where emoji is not null`,
    sql`select entry_id, name, emoji, price_cents, started_at, ended_at from reigns order by id desc limit 30`,
    sql`select distinct entry_id from events where created_at > now() - interval '24 hours' and kind = 'topup' and rank_before is not null and rank_after is not null and rank_after < rank_before`,
    sql`select entry_id from payments where status = 'paid' order by amount_cents desc, created_at asc limit 1`,
    sql`select at, price from (
      select started_at as at, price_cents as price from reigns
      union all select created_at, total_after from events where rank_after = 1 and total_after is not null
    ) x order by at asc limit 300`,
    sql`select entry_id, sum(amount_cents)::int as m from payments where status = 'paid'
      and created_at >= date_trunc('month', now() at time zone 'America/New_York') at time zone 'America/New_York' group by entry_id`,
  ]);
  let king: { id: number; since: string } | null = (kv[0]?.v as any) ?? null;
  const top = rows[0];
  if (top && (!king || king.id !== top.id)) {
    // Si el rey cambió por algo que no fue un pago (p. ej. se ocultó una entrada), se corrige aquí
    king = { id: top.id, since: new Date(top.last_bid_at).toISOString() };
    await sql`insert into kv (k, v) values ('king', ${sql.json(king)}) on conflict (k) do update set v = excluded.v`;
    await sql`update reigns set ended_at = now() where ended_at is null and entry_id <> ${top.id}`;
    const open = await sql`select 1 from reigns where ended_at is null`;
    if (!open.length) await sql`insert into reigns (entry_id, name, emoji, price_cents, started_at) values (${top.id}, ${top.name}, ${top.emoji}, ${top.total_cents}, ${king.since})`;
  }
  if (!top) king = null;
  const nowMs = Date.now();
  const monthMap = new Map(mo.map((r: any) => [r.entry_id, r.m as number]));
  const monthLabel = new Date().toLocaleString("en-US", { month: "long", timeZone: "America/New_York" });
  const climbers = new Set(climb.map((r: any) => r.entry_id));
  const recordId = rec[0]?.entry_id ?? null;
  const mostClicked = rows.reduce<Entry | null>((m, r) => (r.clicks > 0 && (!m || r.clicks > m.clicks) ? r : m), null)?.id ?? null;
  const badges = (r: Entry) => {
    const b: string[] = [];
    if (recordId === r.id) b.push("record");
    if (mostClicked === r.id) b.push("clicks");
    if (nowMs - new Date(r.created_at).getTime() < 864e5) b.push("new");
    else if (climbers.has(r.id)) b.push("climber");
    if (nowMs - new Date(r.last_bid_at).getTime() < 6 * 36e5 && !b.includes("new")) b.push("hot");
    return b.slice(0, 2);
  };
  const kings = rg.map((r: any) => ({ entryId: r.entry_id, name: r.name, emoji: r.emoji || "⭐", price: r.price_cents,
    start: new Date(r.started_at).toISOString(), end: r.ended_at ? new Date(r.ended_at).toISOString() : null }));
  let longest: LiveState["longest"] = null;
  for (const k of kings) {
    const ms = (k.end ? new Date(k.end).getTime() : nowMs) - new Date(k.start).getTime();
    if (!longest || ms > longest.ms) longest = { name: k.name, emoji: k.emoji, ms, current: !k.end };
  }
  const topPrice = tp.map((r: any) => ({ at: new Date(r.at).toISOString(), price: r.price as number }));
  if (top) topPrice.push({ at: new Date().toISOString(), price: top.total_cents });
  return {
    slots: SLOTS,
    now: new Date().toISOString(),
    entries: rows.map((r) => ({ id: r.id, name: r.name, host: host(r.url), total: r.total_cents, clicks: r.clicks, last: new Date(r.last_bid_at).toISOString(), category: r.category || "other", tagline: r.tagline, emoji: r.emoji || "⭐", created: new Date(r.created_at).toISOString(), badges: badges(r), country: r.country, month: monthMap.get(r.id) ?? 0 })),
    monthLabel,
    stats: { ...s, watching: Math.max(1, vis.watching), visitors: vis.visitors },
    king,
    events: ev.map((e: any) => ({ id: e.id, entryId: e.entry_id, name: e.name, amount: e.amount_cents, rank: e.rank_after, kind: e.kind, at: new Date(e.created_at).toISOString(), emoji: e.emoji || "" })),
    taken: tk.map((r: any) => r.emoji),
    kings, longest, topPrice,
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
  category?: string | null; tagline?: string | null; emoji?: string | null; country?: string | null;
}) {
  await ensureSchema();
  const out = await sql.begin(async (tx) => {
    const dup = await tx`select id from payments where reference = ${p.reference} and status = 'paid'`;
    if (dup.length) return null;
    let id = p.entryId ?? null;
    let kind: "new" | "topup" = "topup";
    let rankBefore: number | null = null;
    if (id) {
      const before = await tx`select id from entries where hidden = false and total_cents > 0 order by total_cents desc, last_bid_at asc limit ${SLOTS}`;
      const bi = before.findIndex((r: any) => r.id === id); rankBefore = bi >= 0 ? bi + 1 : null;
    }
    if (id) {
      await tx`update entries set total_cents = total_cents + ${p.amountCents}, last_bid_at = now() where id = ${id}`;
    } else {
      // Emoji: el elegido si sigue libre; si no, el primero libre
      await tx`lock table entries in share row exclusive mode`;
      const used = new Set((await tx`select emoji from entries where emoji is not null`).map((r: any) => r.emoji));
      const emoji = isEmoji(p.emoji) && !used.has(p.emoji!) ? p.emoji! : (EMOJIS.find((e) => !used.has(e)) ?? null);
      const [row] = await tx`insert into entries (name, url, total_cents, category, tagline, emoji, country)
        values (${p.name!}, ${p.url!}, ${p.amountCents}, ${cleanCategory(p.category)}, ${cleanTagline(p.tagline)}, ${emoji}, ${isCountry(p.country) ? p.country! : null}) returning id`;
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
    await tx`insert into events (entry_id, name, amount_cents, rank_after, kind, rank_before, total_after)
      select id, name, ${p.amountCents}, ${rank}, ${kind}, ${rankBefore}, total_cents from entries where id = ${id}`;

    // Rey
    const [kv] = await tx`select v from kv where k = 'king'`;
    const oldKing = (kv?.v as any)?.id ?? null;
    if (ranked[0] && ranked[0].id !== oldKing) {
      await tx`insert into kv (k, v) values ('king', ${tx.json({ id: ranked[0].id, since: new Date().toISOString() })})
        on conflict (k) do update set v = excluded.v`;
      await tx`update reigns set ended_at = now() where ended_at is null`;
      await tx`insert into reigns (entry_id, name, emoji, price_cents)
        select id, name, emoji, total_cents from entries where id = ${ranked[0].id}`;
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
  const s = (t || "").trim().replace(/\s+/g, " ").slice(0, 120);
  return s.length ? s : null;
}

/** Página de detalle de un negocio: datos, puesto, puesto en su categoría e historial. */
export async function entryDetail(id: number) {
  await ensureSchema();
  const [e] = await sql`select id, name, url, total_cents, clicks, last_bid_at, created_at, category, tagline, emoji, country, hidden from entries where id = ${id}`;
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
    tagline: e.tagline as string | null, country: (e.country || null) as string | null, emoji: (e.emoji || "⭐") as string, created: new Date(e.created_at).toISOString(), last: new Date(e.last_bid_at).toISOString(),
    rank: r.rank as number, catRank: r.cat_rank as number, onBoard: r.rank <= SLOTS,
    above: above ? { id: above.id as number, name: above.name as string, toPass: above.total_cents - e.total_cents + 100 } : null,
    history: history.map((h: any) => ({ amount: h.amount_cents as number, rank: h.rank_after as number | null, kind: h.kind as string, at: new Date(h.created_at).toISOString() })),
  };
}

/** ¿Sigue libre este emoji? */
export async function emojiFree(e: string) {
  await ensureSchema();
  const r = await sql`select 1 from entries where emoji = ${e} limit 1`;
  return r.length === 0;
}
