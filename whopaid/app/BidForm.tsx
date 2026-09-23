"use client";
import { useEffect, useState } from "react";
import { CATEGORIES } from "@/lib/categories";
import { EMOJIS } from "@/lib/emojis";
import { COUNTRY_CODES, flag, countryName } from "@/lib/countries";

type E = { id: number; name: string; total: number };

export default function BidForm({ entries, entryMin, taken = [] }: { entries: E[]; entryMin: number; taken?: string[] }) {
  const [entryId, setEntryId] = useState("");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState("other");
  const [tagline, setTagline] = useState("");
  const [emoji, setEmoji] = useState("");
  const [country, setCountry] = useState("");
  const [allEmojis, setAllEmojis] = useState(false);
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

  // Precio para quedar en el top K (como negocio nuevo o sumando al elegido)
  const me = entries.find(x => String(x.id) === entryId);
  const others = me ? entries.filter(x => x.id !== me.id) : entries;
  const need = (k: number) => {
    const base = me ? me.total : 0;
    const target = others.length >= k ? others[k - 1].total + 100 : 100;
    if (me && others.length < k) return 0;
    return Math.max(me ? 0 : Math.max(100, entryMin * 100), target - base) / 100;
  };
  const picks = [
    { label: "👑 #1", usd: need(1) },
    { label: "Top 3", usd: need(3) },
    { label: "Top 10", usd: need(10) },
    { label: me ? "+$5" : "Just get in", usd: me ? 5 : Math.max(1, entryMin) },
  ];

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (amount < 1) return setErr("Minimum is $1.");
    if (!entryId && amount < entryMin) return setErr(`Board is full. You need at least $${entryMin} to enter.`);
    if (!agree) return setErr("Tick the box: paid listing, non-refundable.");
    setBusy(true);
    try {
      const body = { entryId: entryId || null, name, url, amount, email, category, tagline, emoji, country };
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
        <div className="full"><label>What spots cost right now</label>
          <div className="picks">
            {picks.map(p => <button type="button" key={p.label} className={amount === p.usd ? "on" : ""} disabled={p.usd === 0} onClick={() => setAmount(p.usd)}>
              <b>{p.label}</b><span>{p.usd === 0 ? "✓ already" : `$${p.usd.toLocaleString("en-US")}`}</span></button>)}
          </div></div>
        <div><label htmlFor="amount">Amount (USD)</label><input id="amount" type="number" min={1} step={1} value={amount} onChange={e => setAmount(Number(e.target.value))} /></div>
        {!entryId && <>
          <div><label htmlFor="name">Business name</label><input id="name" maxLength={40} value={name} onChange={e => setName(e.target.value)} placeholder="Acme Coffee" /></div>
          <div><label htmlFor="url">Link</label><input id="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://" /></div>
          <div><label htmlFor="cat">Category</label>
            <select id="cat" value={category} onChange={e => setCategory(e.target.value)}>
              {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select></div>
          <div><label htmlFor="country">Country</label>
            <select id="country" value={country} onChange={e => setCountry(e.target.value)}>
              <option value="">🌍 Choose (optional)</option>
              {COUNTRY_CODES.map(c => <option key={c} value={c}>{flag(c)} {countryName(c)}</option>)}
            </select></div>
          <div className="full"><label htmlFor="tag">Your message (optional, 120 characters)</label><input id="tag" maxLength={120} value={tagline} onChange={e => setTagline(e.target.value)} placeholder="Best espresso in Brooklyn. 2-for-1 on Fridays." /></div>
          <div className="full"><label>Your emoji · yours for life, nobody else can have it</label>
            <div className="emojis" role="radiogroup" aria-label="Pick your emoji">
              {(() => { const free = EMOJIS.filter(x => !taken.includes(x)); const shown = allEmojis ? free : free.slice(0, 24);
                return <>{shown.map(x => <button type="button" key={x} role="radio" aria-checked={emoji === x} className={emoji === x ? "on" : ""} onClick={() => setEmoji(emoji === x ? "" : x)}>{x}</button>)}
                  {!allEmojis && free.length > 24 && <button type="button" className="more" onClick={() => setAllEmojis(true)}>+{free.length - 24}</button>}</>; })()}
            </div>
            <p className="note">{emoji ? <>You picked {emoji}. It stays yours forever.</> : <>{EMOJIS.length - taken.length} left. If you skip, we give you a free one.</>}</p>
          </div>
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
      <div className="secure">
        <div className="sec-top">🔒 <b>Secure checkout by Stripe</b></div>
        <div className="sec-methods">{pay === "card"
          ? <>Visa · Mastercard · Amex · Discover · Apple Pay · Google Pay</>
          : <>Zelle from any US bank · you get a reference code · we confirm by email</>}</div>
        <ul>
          <li>We never see or store your card. Stripe handles it (PCI-DSS Level 1).</li>
          <li>Receipt by email the moment you pay.</li>
          <li>Your listing goes live in seconds, and every payment is listed publicly on the <a href="/payments">payment ledger</a>.</li>
        </ul>
      </div>
      <p className="note">Minimum $1. New entries need at least ${entryMin} while the board is full. To pass someone you need $1 more than their total. Clicks on your link are counted and shown.</p>
    </form>
  );
}
