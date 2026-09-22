"use client";
import { useEffect, useState } from "react";
import { CATEGORIES } from "@/lib/categories";

type E = { id: number; name: string; total: number };

export default function BidForm({ entries, entryMin }: { entries: E[]; entryMin: number }) {
  const [entryId, setEntryId] = useState("");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState("other");
  const [tagline, setTagline] = useState("");
  const [amount, setAmount] = useState(1);
  const [email, setEmail] = useState("");
  const [pay, setPay] = useState<"card" | "zelle">("card");
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [zelle, setZelle] = useState<{ reference: string; contact: string } | null>(null);

  // Lee los enlaces "Take #1" / "to pass" (/#bid?entry=..&amount=..) y los del correo (/?entry=..&amount=..#bid)
  useEffect(() => {
    const read = () => {
      const h = window.location.hash;
      const q = h.startsWith("#bid?") ? new URLSearchParams(h.split("?")[1]) : new URLSearchParams(window.location.search);
      if (!h.startsWith("#bid") && !q.get("amount")) return;
      if (q.get("entry")) setEntryId(q.get("entry")!); else if (h.startsWith("#bid?")) setEntryId("");
      if (q.get("amount")) setAmount(Math.max(1, Math.ceil(Number(q.get("amount")))));
      setTimeout(() => document.getElementById("bid")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    };
    read();
    const onClick = (ev: MouseEvent) => {
      const a = (ev.target as HTMLElement).closest?.("a[href^='/#bid']") as HTMLAnchorElement | null;
      if (a && a.getAttribute("href") === "/" + window.location.hash) { ev.preventDefault(); read(); }
    };
    window.addEventListener("hashchange", read); document.addEventListener("click", onClick);
    return () => { window.removeEventListener("hashchange", read); document.removeEventListener("click", onClick); };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (amount < 1) return setErr("Minimum is $1.");
    if (!entryId && amount < entryMin) return setErr(`Board is full. You need at least $${entryMin} to enter.`);
    if (!agree) return setErr("Tick the box: paid listing, non-refundable.");
    setBusy(true);
    try {
      const body = { entryId: entryId || null, name, url, amount, email, category, tagline };
      const r = await fetch(pay === "card" ? "/api/checkout" : "/api/zelle", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Something went wrong.");
      if (pay === "card") window.location.href = j.url; else setZelle(j);
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  }

  if (zelle) return (
    <div id="bid" className="zelle" style={{ marginTop: 32, padding: 16, border: "2px solid var(--ink)" }}>
      <strong>Almost there.</strong> Send <strong>${amount}</strong> by Zelle to <strong>{zelle.contact}</strong> with the memo <strong>{zelle.reference}</strong>.
      Then email a screenshot to <a href={`mailto:pay@whopaidmost.com?subject=${zelle.reference}`}>pay@whopaidmost.com</a> with that reference. We add you within 1 hour, 8am–11pm ET.
    </div>
  );

  return (
    <form id="bid" onSubmit={submit} autoComplete="off">
      <h2>Get on the board</h2>
      <div className="grid">
        <div><label htmlFor="existing">Add to an existing entry</label>
          <select id="existing" value={entryId} onChange={e => setEntryId(e.target.value)}>
            <option value="">— new entry —</option>
            {entries.map(x => <option key={x.id} value={x.id}>{x.name} (${Math.round(x.total / 100)})</option>)}
          </select></div>
        <div><label htmlFor="amount">Amount (USD)</label><input id="amount" type="number" min={1} step={1} value={amount} onChange={e => setAmount(Number(e.target.value))} /></div>
        {!entryId && <>
          <div><label htmlFor="name">Business name</label><input id="name" maxLength={40} value={name} onChange={e => setName(e.target.value)} placeholder="Acme Coffee" /></div>
          <div><label htmlFor="url">Link</label><input id="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://" /></div>
          <div><label htmlFor="cat">Category</label>
            <select id="cat" value={category} onChange={e => setCategory(e.target.value)}>
              {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select></div>
          <div><label htmlFor="tag">One-line pitch (optional)</label><input id="tag" maxLength={70} value={tagline} onChange={e => setTagline(e.target.value)} placeholder="Best espresso in Brooklyn" /></div>
        </>}
        {pay === "zelle" && <div><label htmlFor="email">Your email (for the Zelle confirmation)</label><input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} /></div>}
      </div>
      <div className="pay">
        <label><input type="radio" name="pay" checked={pay === "card"} onChange={() => setPay("card")} /> Card (instant)</label>
        <label><input type="radio" name="pay" checked={pay === "zelle"} onChange={() => setPay("zelle")} /> Zelle (added manually within 1h)</label>
      </div>
      {err && <div className="err">{err}</div>}
      <div className="actions">
        <button type="submit" disabled={busy}>{pay === "card" ? `Pay $${amount || 0} with card` : `Continue with Zelle ($${amount || 0})`}</button>
        <label className="agree"><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} /> I agree this is a paid listing, non-refundable.</label>
      </div>
      <p className="note">Minimum $1. New entries need at least ${entryMin} while the board is full. To pass someone you need $1 more than their total. Clicks on your link are counted and shown.</p>
    </form>
  );
}
