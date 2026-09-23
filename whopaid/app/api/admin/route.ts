import { NextResponse } from "next/server";
import sql, { ensureSchema, applyPayment } from "@/lib/db";
import { setSponsorHidden } from "@/lib/sponsors";

// Autenticación: middleware.ts (Basic auth con ADMIN_PASSWORD).
export async function POST(req: Request) {
  await ensureSchema();
  const { action, id } = await req.json();
  if (action === "approve") {
    const [p] = await sql`select * from payments where id=${id} and status='pending'`;
    if (!p) return NextResponse.json({ error: "not found" }, { status: 404 });
    await applyPayment({ entryId: p.entry_id, name: p.pending_name, url: p.pending_url,
      amountCents: p.amount_cents, method: "zelle", reference: p.reference, email: p.payer_email,
      category: p.pending_category, tagline: p.pending_tagline, emoji: p.pending_emoji, country: p.pending_country });
  } else if (action === "reject") {
    await sql`update payments set status='rejected' where id=${id}`;
  } else if (action === "hide") {
    await sql`update entries set hidden=true where id=${id}`;
  } else if (action === "sponsor-hide" || action === "sponsor-unhide") {
    await setSponsorHidden(Number(id), action === "sponsor-hide");
  } else if (action === "unhide") {
    await sql`update entries set hidden=false where id=${id}`;
  }
  return NextResponse.json({ ok: true });
}
