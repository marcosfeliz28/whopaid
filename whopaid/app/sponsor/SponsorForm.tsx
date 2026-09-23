"use client";
import { useState } from "react";

export default function SponsorForm() {
  const [f, setF] = useState({ name: "", url: "", tagline: "", emoji: "", agree: false });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((x) => ({ ...x, [k]: v }));
  async function go(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      const r = await fetch("/api/sponsor", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(f) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error || "Something went wrong.");
      window.location.href = j.url;
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={go}>
      <h2>Get a sponsor spot</h2>
      <div className="grid">
        <div><label htmlFor="sn">Brand name</label><input id="sn" maxLength={40} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Acme Coffee" /></div>
        <div><label htmlFor="su">Link</label><input id="su" value={f.url} onChange={(e) => set("url", e.target.value)} placeholder="https://" /></div>
        <div className="full"><label htmlFor="st">Message (120 characters)</label><input id="st" maxLength={120} value={f.tagline} onChange={(e) => set("tagline", e.target.value)} placeholder="Free delivery this week" /></div>
      </div>
      {err && <div className="err">{err}</div>}
      <div className="actions">
        <button type="submit" disabled={busy}>Subscribe · $49/month</button>
        <label className="agree"><input type="checkbox" checked={f.agree} onChange={(e) => set("agree", e.target.checked)} /> <span>I agree: monthly sponsorship, no refunds, cancel anytime (<a href="/terms">terms</a>).</span></label>
      </div>
      <div className="secure"><div className="sec-top">🔒 <b>Secure checkout by Stripe</b></div><div className="sec-methods">Visa · Mastercard · Amex · Discover · Apple Pay · Google Pay</div></div>
    </form>
  );
}
