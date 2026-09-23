import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { entryDetail, catLabel, SLOTS } from "@/lib/db";
import Embed from "./Embed";

export const dynamic = "force-dynamic";

const usd = (c: number) => "$" + Math.round(c / 100).toLocaleString("en-US");
const day = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) + " ET";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const e = await entryDetail(Number(id)).catch(() => null);
  if (!e) return { title: "Not found — WhoPaidMost.com" };
  const t = `${e.emoji} ${e.name} is #${e.rank} on WhoPaidMost.com (${usd(e.total)})`;
  return { title: t, description: e.tagline || "Pay more than #1 and you're #1.", openGraph: { title: t, description: e.tagline || "Pay more than #1 and you're #1." } };
}

export default async function EntryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const e = await entryDetail(Number(id));
  if (!e) notFound();
  const site = process.env.SITE_URL || "https://whopaidmost.com";
  const link = `${site}/e/${e.id}`;
  const text = encodeURIComponent(`${e.emoji} ${e.name} is #${e.rank} on WhoPaidMost.com with ${usd(e.total)}. Think you can pass them?`);
  return (
    <div className="wrap">
      <header className="top"><h1><a href="/">WhoPaidMost<span>.com</span></a></h1><nav className="nav"><a href="/">← Board</a><a href="/faq">FAQ</a></nav></header>
      <section className={"king" + (e.rank === 1 ? "" : " plain")} style={{ marginTop: 24 }}>
        <div className="crown">{e.rank === 1 ? "👑 #1 · THE KING" : e.onBoard ? `#${e.rank} OF ${SLOTS}` : "OFF THE BOARD"}{e.catRank === 1 && e.category !== "other" ? ` · #1 IN ${catLabel(e.category).toUpperCase()}` : ""}</div>
        <div className="kname">
          {e.host && <img src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(e.host)}&sz=64`} alt="" width={40} height={40} />}
          <span className="kem">{e.emoji}</span><a href={`/go/${e.id}`} target="_blank" rel="noopener nofollow">{e.name}</a>
        </div>
        {e.tagline && <div className="ktag">{e.tagline}</div>}
        <div className="kamt">{usd(e.total)}</div>
        <div className="kmeta">
          <span>{catLabel(e.category)} · #{e.catRank} in category</span>
          <span>{e.clicks.toLocaleString("en-US")} clicks</span>
          <span>{e.host}</span>
        </div>
        <div className="row-btns">
          <a className="btn gold" href={`/#bid?entry=${e.id}&amount=1`}>Add money to this listing</a>
          {e.above && <a className="btn ghostw" href={`/#bid?entry=${e.id}&amount=${e.above.toPass / 100}`}>Pass {e.above.name} for {usd(e.above.toPass)}</a>}
        </div>
      </section>

      <h3 className="bh">Share</h3>
      <p className="row-btns">
        <a className="btn" href={`https://x.com/intent/tweet?text=${text}&url=${encodeURIComponent(link)}`} target="_blank" rel="noopener">Share on X</a>
        <a className="btn" href={`https://wa.me/?text=${text}%20${encodeURIComponent(link)}`} target="_blank" rel="noopener">WhatsApp</a>
      </p>

      <h3 className="bh">Badge for your website</h3>
      <p className="note">Show visitors your rank. It updates by itself.</p>
      <Embed img={`/badge/${e.id}`} code={`<a href="${link}" target="_blank" rel="noopener"><img src="${site}/badge/${e.id}" alt="${e.name} on WhoPaidMost.com" height="28"></a>`} />

      <h3 className="bh">Payment history</h3>
      <ol className="board">
        {e.history.map((h, i) => (
          <li key={i} className="open hist">
            <div className="pos">{h.kind === "new" ? "🔥" : "⬆️"}</div>
            <div>{h.kind === "new" ? "Joined" : "Added"} <b>{usd(h.amount)}</b>{h.rank ? <> → #{h.rank}</> : null}</div>
            <div className="when">{day(h.at)}</div>
          </li>
        ))}
      </ol>
      <p className="note" style={{ marginTop: 16 }}>Listed since {day(e.created)}. Sponsored listing, not a review.</p>
    </div>
  );
}
