import sql, { ensureSchema } from "./db";

export const SPONSOR_SLOTS = 2;
export const SPONSOR_CENTS = 4900; // $49 al mes

let ready: Promise<void> | null = null;
function schema() {
  if (!ready) ready = (async () => {
    await ensureSchema();
    await sql`create table if not exists sponsors (
      id serial primary key,
      name text not null,
      url text not null,
      tagline text,
      emoji text,
      email text,
      stripe_sub text unique,
      active_until timestamptz not null,
      hidden boolean not null default false,
      created_at timestamptz not null default now()
    )`;
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

export type Sponsor = { id: number; name: string; url: string; host: string; tagline: string | null; emoji: string | null };
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };

export async function activeSponsors(): Promise<Sponsor[]> {
  await schema();
  const rows = await sql`select id, name, url, tagline, emoji from sponsors where hidden = false and active_until > now() order by created_at asc limit ${SPONSOR_SLOTS}`;
  return rows.map((r: any) => ({ id: r.id, name: r.name, url: r.url, host: host(r.url), tagline: r.tagline, emoji: r.emoji }));
}
export async function freeSlots() {
  await schema();
  const [{ n }] = await sql`select count(*)::int as n from sponsors where hidden = false and active_until > now()`;
  return Math.max(0, SPONSOR_SLOTS - n);
}
/** Primer pago de la suscripción: activa el espacio por el periodo pagado. */
export async function startSponsor(p: { sub: string; name: string; url: string; tagline: string | null; emoji: string | null; email: string | null; until: Date }) {
  await schema();
  await sql`insert into sponsors (name, url, tagline, emoji, email, stripe_sub, active_until)
    values (${p.name}, ${p.url}, ${p.tagline}, ${p.emoji}, ${p.email}, ${p.sub}, ${p.until})
    on conflict (stripe_sub) do update set active_until = greatest(sponsors.active_until, excluded.active_until)`;
}
/** Renovación mensual pagada: extiende. Cancelación o impago: termina. */
export async function extendSponsor(sub: string, until: Date) {
  await schema();
  await sql`update sponsors set active_until = greatest(active_until, ${until}) where stripe_sub = ${sub}`;
}
export async function endSponsor(sub: string) {
  await schema();
  await sql`update sponsors set active_until = least(active_until, now()) where stripe_sub = ${sub}`;
}
export async function allSponsors() {
  await schema();
  return sql`select * from sponsors order by created_at desc limit 50`;
}
export async function setSponsorHidden(id: number, hidden: boolean) {
  await schema();
  await sql`update sponsors set hidden = ${hidden} where id = ${id}`;
}
