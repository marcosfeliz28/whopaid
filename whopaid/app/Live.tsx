"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LiveState } from "@/lib/db";
import BidForm from "./BidForm";
import { CATEGORIES, catLabel } from "@/lib/categories";
import { Kings, PriceChart, NewKing, BADGE } from "./Extras";
import { flag, countryName } from "@/lib/countries";

const usd = (c: number) => "$" + Math.round(c / 100).toLocaleString("en-US");
const num = (n: number) => n.toLocaleString("en-US");
function ago(iso: string, now: number) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 45) return "just now";
  const m = Math.round(s / 60); if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}
function clock(iso: string, now: number) {
  let s = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  const p = (x: number) => String(x).padStart(2, "0");
  return (d ? `${d}d ` : "") + `${p(h)}:${p(m)}:${p(s)}`;
}
const logo = (host: string) => host ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64` : "";
function vid() {
  try {
    let v = localStorage.getItem("wpm_vid");
    if (!v) { v = crypto.randomUUID(); localStorage.setItem("wpm_vid", v); }
    return v;
  } catch { return (globalThis as any).__wpm_vid ||= Math.random().toString(36).slice(2) + Date.now().toString(36); }
}
const medal = (r: number) => (r === 2 ? "🥈" : r === 3 ? "🥉" : null);
function eventText(e: LiveState["events"][number]) {
  const rank = e.rank ? ` #${e.rank}` : "";
  const n = <b>{e.emoji ? e.emoji + " " : ""}{e.name}</b>;
  if (e.rank === 1) return <>👑 {n} took #1 with {usd(e.amount)}</>;
  if (e.kind === "new") return <>🔥 {n} joined{rank ? <> at{rank}</> : null} with {usd(e.amount)}</>;
  return <>⬆️ {n} added {usd(e.amount)}{rank ? <> → now{rank}</> : null}</>;
}

export default function Live({ initial, sponsors }: { initial: LiveState; sponsors?: React.ReactNode }) {
  const [st, setSt] = useState(initial);
  const [now, setNow] = useState(() => new Date(initial.now).getTime());
  const [flash, setFlash] = useState<Record<number, "up" | "new">>({});
  const [toast, setToast] = useState<LiveState["events"][number] | null>(null);
  const prev = useRef<Map<number, number>>(new Map(initial.entries.map((e, i) => [e.id, i])));
  const lastEvent = useRef(initial.events[0]?.id ?? 0);
  const [showAll, setShowAll] = useState(false);
  const [cat, setCat] = useState("all");
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<"all" | "month">("all");
  const [cc, setCc] = useState("");

  // Reloj (cronómetro del rey y "hace X min")
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  // Estado en vivo cada 5 s + cuenta de visitantes reales
  useEffect(() => {
    let alive = true;
    const id = vid();
    const pull = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch("/api/state", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ vid: id }), cache: "no-store" });
        if (!r.ok || !alive) return;
        const next: LiveState = await r.json();
        const f: Record<number, "up" | "new"> = {};
        next.entries.forEach((e, i) => {
          const was = prev.current.get(e.id);
          if (was === undefined) f[e.id] = "new"; else if (i < was) f[e.id] = "up";
        });
        prev.current = new Map(next.entries.map((e, i) => [e.id, i]));
        if (Object.keys(f).length) { setFlash(f); setTimeout(() => alive && setFlash({}), 2600); }
        const newest = next.events[0];
        if (newest && newest.id > lastEvent.current) { lastEvent.current = newest.id; setToast(newest); setTimeout(() => alive && setToast(null), 6000); }
        setSt(next);
      } catch {}
    };
    pull();
    const t = setInterval(pull, 5000);
    const vis = () => { if (!document.hidden) pull(); };
    document.addEventListener("visibilitychange", vis);
    return () => { alive = false; clearInterval(t); document.removeEventListener("visibilitychange", vis); };
  }, []);

  const { entries, stats, slots, king, events } = st;
  const top = entries[0];
  const toTop = top ? top.total + 100 : 100;
  const full = entries.length >= slots;
  const entryMin = full ? entries[slots - 1].total + 100 : 100;
  const podium = entries.slice(1, 3);
  const rest = entries.slice(3);
  const visibleRest = showAll ? rest : rest.slice(0, 49);
  const openFrom = entries.length + 1;
  const openShown = full ? [] : Array.from({ length: Math.min(3, slots - entries.length) }, (_, i) => openFrom + i);
  const openLeft = slots - entries.length - openShown.length;
  const pct = Math.min(100, Math.round((entries.length / slots) * 100));
  const ticker = useMemo(() => events.slice(0, 10), [events]);
  // Puesto de cada negocio dentro de su categoría
  const catRank = useMemo(() => {
    const seen: Record<string, number> = {}; const m = new Map<number, number>();
    entries.forEach((e) => { seen[e.category] = (seen[e.category] || 0) + 1; m.set(e.id, seen[e.category]); });
    return m;
  }, [entries]);
  const counts = useMemo(() => {
    const c: Record<string, number> = {}; entries.forEach((e) => { c[e.category] = (c[e.category] || 0) + 1; }); return c;
  }, [entries]);
  // #1 de cada país
  const ccTop = useMemo(() => { const m = new Map<string, number>(); entries.forEach((e) => { if (e.country && !m.has(e.country)) m.set(e.country, e.id); }); return m; }, [entries]);
  const countries = useMemo(() => [...new Set(entries.map((e) => e.country).filter(Boolean) as string[])], [entries]);
  const filtering = cat !== "all" || q.trim() !== "" || cc !== "" || mode === "month";
  const needle = q.trim().toLowerCase();
  const base = mode === "month"
    ? entries.filter((e) => e.month > 0).sort((a, b) => b.month - a.month).map((e, i) => ({ e, r: i + 1, amt: e.month }))
    : entries.map((e, i) => ({ e, r: i + 1, amt: e.total }));
  const filtered = filtering
    ? base.filter(({ e }) => (cat === "all" || e.category === cat) && (!cc || e.country === cc)
        && (!needle || e.name.toLowerCase().includes(needle) || (e.tagline || "").toLowerCase().includes(needle) || e.host.includes(needle)))
    : [];

  return (
    <>
      <header className="top">
        <h1><a href="/">WhoPaidMost<span>.com</span></a></h1>
        <nav className="nav"><a href="#how">How it works</a><a href="/faq">FAQ</a><span className="live"><i />LIVE · {num(stats.watching)} watching</span></nav>
      </header>

      {ticker.length > 0 && (
        <div className="ticker" aria-label="Latest payments">
          <div className={"track" + (ticker.length > 1 ? " run" : "")}>
            {[...ticker, ...(ticker.length > 1 ? ticker : [])].map((e, i) => (
              <span key={i}>{eventText(e)} <em>· {ago(e.at, now)}</em></span>
            ))}
          </div>
        </div>
      )}

      <section className="hero">
        <p className="kicker">The only ranking where money decides everything</p>
        <h2>Pay more than #1<br />and you&apos;re #1.</h2>
        <p className="sub">{slots} spots. Every dollar is public. The board moves live.</p>
        <div className="fill"><div style={{ width: `${Math.max(pct, 2)}%` }} /></div>
        <p className="filltxt"><b>{entries.length}/{slots}</b> spots taken{!full ? <> · open spots start at <b>$1</b></> : <> · you need <b>{usd(entryMin)}</b> to get in</>}</p>
      </section>

      <section className={"king" + (top && flash[top.id] ? " flash" : "")}>
        {top ? (
          <>
            <div className="crown">👑 #1 · THE KING</div>
            <div className="kname">
              {top.host && <img src={logo(top.host)} alt="" width={40} height={40} />}
              <span className="kem">{top.emoji}</span><a href={`/go/${top.id}`} target="_blank" rel="noopener nofollow">{top.name}</a>
            </div>
            {top.badges.length > 0 && <div className="kbadges">{top.badges.map((b) => <span key={b} className={"chip " + BADGE[b].c}>{BADGE[b].t}</span>)}</div>}
            {top.tagline && <div className="ktag">{top.tagline}</div>}
            <div className="kamt">{usd(top.total)}</div>
            <div className="kmeta">
              <span>Reigning for <b className="mono">{king ? clock(king.since, now) : "—"}</b></span>
              <span>{num(top.clicks)} clicks</span>
              <span>{catLabel(top.category)}</span>
              <a href={`/e/${top.id}`}>Details →</a>
            </div>
            <a className="btn gold" href={`/#bid?amount=${toTop / 100}`}>Dethrone them for {usd(toTop)} →</a>
          </>
        ) : (
          <>
            <div className="crown">👑 #1 · THE THRONE IS EMPTY</div>
            <div className="kamt">$1</div>
            <a className="btn gold" href="/#bid?amount=1">Become the king for $1 →</a>
          </>
        )}
      </section>

      <div className="stats">
        <div className="stat"><div className="n">{usd(stats.total)}</div><div className="l">Total paid to be here</div></div>
        <div className="stat"><div className="n">{usd(stats.biggest)}</div><div className="l">Biggest single payment</div></div>
        <div className="stat"><div className="n">{num(stats.bids24)}</div><div className="l">Payments last 24h</div></div>
        <div className="stat"><div className="n">{num(stats.clicks)}</div><div className="l">Clicks sent to businesses</div></div>
      </div>

      {podium.length > 0 && (
        <div className="podium">
          {podium.map((e, j) => {
            const r = j + 2; const pass = entries[r - 2].total - e.total + 100;
            return (
              <div key={e.id} className={`pod p${r}` + (flash[e.id] ? " flash-up" : "")}>
                <div className="pmed">{medal(r)} <span>#{r}</span></div>
                <div className="pname"><span>{e.emoji}</span> <a href={`/go/${e.id}`} target="_blank" rel="noopener nofollow">{e.name}</a></div>
                {e.badges.length > 0 && <div className="pbadges">{e.badges.map((b) => <span key={b} className={"chip " + BADGE[b].c}>{BADGE[b].t}</span>)}</div>}
                <div className="pamt">{usd(e.total)}</div>
                <div className="pmeta">{num(e.clicks)} clicks · <a href={`/e/${e.id}`}>details</a></div>
                <a className="pass" href={`/#bid?entry=${e.id}&amount=${pass / 100}`}>+{usd(pass)} to pass #{r - 1}</a>
              </div>
            );
          })}
        </div>
      )}

      {sponsors}

      <PriceChart points={st.topPrice} now={now} />
      <Kings kings={st.kings} longest={st.longest} now={now} />

      <h3 className="bh">The board</h3>
      <div className="tools">
        <div className="seg" role="tablist" aria-label="Board">
          <button role="tab" aria-selected={mode === "all"} className={mode === "all" ? "on" : ""} onClick={() => setMode("all")}>🏛️ All-time</button>
          <button role="tab" aria-selected={mode === "month"} className={mode === "month" ? "on" : ""} onClick={() => setMode("month")}>📅 {st.monthLabel} only</button>
        </div>
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={cat === "all"} className={cat === "all" ? "on" : ""} onClick={() => setCat("all")}>All <small>{entries.length}</small></button>
          {CATEGORIES.map((c) => (
            <button key={c.id} role="tab" aria-selected={cat === c.id} className={cat === c.id ? "on" : ""} onClick={() => setCat(c.id)}>{c.label} <small>{counts[c.id] || 0}</small></button>
          ))}
        </div>
        <div className="searchrow">
          <input className="search" type="search" placeholder="Search businesses…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search businesses" />
          {countries.length > 0 && <select className="ccsel" value={cc} onChange={(e) => setCc(e.target.value)} aria-label="Country">
            <option value="">🌍 All countries</option>
            {countries.map((c) => <option key={c} value={c}>{flag(c)} {countryName(c)}</option>)}
          </select>}
        </div>
        {mode === "month" && <p className="note">Ranked by money paid in {st.monthLabel} only. Resets on the 1st. The #1 of the month is crowned King of {st.monthLabel}.</p>}
      </div>
      {filtering ? (
        <ol className="board">
          {filtered.length === 0 && (
            <li className="open sum">{mode === "month" && cat === "all" && !needle && !cc ? <>Nobody has paid in {st.monthLabel} yet. <a href="/#bid?amount=1">Be King of {st.monthLabel} for $1 →</a></>
              : cat !== "all" && !needle
              ? <>No {catLabel(cat)} business yet. <a href="/#bid?amount=1">Be #1 in {catLabel(cat)} for $1 →</a></>
              : <>Nothing matches “{q}”.</>}</li>
          )}
          {filtered.map(({ e, r, amt }) => (
            <li key={e.id} className={"row" + (r <= 3 ? ` p${r}` : "")}>
              <div className="pos">{r === 1 ? "👑" : medal(r) ?? `#${r}`}</div>
              {e.host ? <img className="fav" src={logo(e.host)} alt="" width={28} height={28} loading="lazy" /> : <span className="fav" />}
              <div className="who">
                <div className="name"><span className="em">{e.emoji}</span>{e.country && <span className="fl" title={countryName(e.country)}>{flag(e.country)}</span>}<a href={`/go/${e.id}`} target="_blank" rel="noopener nofollow">{e.name}</a>
                  {mode === "month" && r === 1 && <span className="chip gold">👑 King of {st.monthLabel}</span>}
                  {e.country && ccTop.get(e.country) === e.id && <span className="chip">#1 in {flag(e.country)}</span>}
                  {catRank.get(e.id) === 1 && e.category !== "other" && <span className="chip gold">#1 in {catLabel(e.category)}</span>}
                  {e.badges.map((b) => <span key={b} className={"chip " + BADGE[b].c}>{BADGE[b].t}</span>)}</div>
                {e.tagline && <div className="tag">{e.tagline}</div>}
                <div className="meta">{catLabel(e.category)} · {num(e.clicks)} clicks · <a href={`/e/${e.id}`}>details</a></div>
              </div>
              <div className="amt">{usd(amt)}
                {mode === "all" && r > 1 && <a className="pass" href={`/#bid?entry=${e.id}&amount=${(entries[r - 2].total - e.total + 100) / 100}`}>+{usd(entries[r - 2].total - e.total + 100)} to pass</a>}
                {mode === "month" && r > 1 && <a className="pass" href={`/#bid?entry=${e.id}&amount=${(base[r - 2].amt - amt + 100) / 100}`}>+{usd(base[r - 2].amt - amt + 100)} to pass</a>}
              </div>
            </li>
          ))}
        </ol>
      ) : (
      <ol className="board">
        {visibleRest.map((e, j) => {
          const i = j + 3; const r = i + 1;
          const pass = entries[i - 1].total - e.total + 100;
          return (
            <li key={e.id} className={"row" + (r <= 3 ? ` p${r}` : "") + (flash[e.id] ? ` flash-${flash[e.id]}` : "")}>
              <div className="pos">{medal(r) ?? `#${r}`}</div>
              {e.host ? <img className="fav" src={logo(e.host)} alt="" width={28} height={28} loading="lazy" /> : <span className="fav" />}
              <div className="who">
                <div className="name"><span className="em">{e.emoji}</span>{e.country && <span className="fl" title={countryName(e.country)}>{flag(e.country)}</span>}<a href={`/go/${e.id}`} target="_blank" rel="noopener nofollow">{e.name}</a>
                  {e.country && ccTop.get(e.country) === e.id && <span className="chip">#1 in {flag(e.country)}</span>}
                  {catRank.get(e.id) === 1 && e.category !== "other" && <span className="chip gold">#1 in {catLabel(e.category)}</span>}
                  {e.badges.map((b) => <span key={b} className={"chip " + BADGE[b].c}>{BADGE[b].t}</span>)}</div>
                {e.tagline && <div className="tag">{e.tagline}</div>}
                <div className="meta">{num(e.clicks)} clicks · paid {ago(e.last, now)} · <a href={`/e/${e.id}`}>details</a></div>
              </div>
              <div className="amt">{usd(e.total)}
                <a className="pass" href={`/#bid?entry=${e.id}&amount=${pass / 100}`}>+{usd(pass)} to pass</a>
              </div>
            </li>
          );
        })}
        {!showAll && rest.length > visibleRest.length && (
          <li className="more"><button className="ghost" onClick={() => setShowAll(true)}>Show all {entries.length} →</button></li>
        )}
        {openShown.map((r) => (
          <li key={"o" + r} className="open">
            <div className="pos">#{r}</div>
            <div>Open · <b>$1</b> takes it</div>
            <a className="pass" href="/#bid?amount=1">Claim →</a>
          </li>
        ))}
        {openLeft > 0 && <li className="open sum">#{openFrom + openShown.length}–#{slots}: {openLeft} more spots open at $1 each.</li>}
      </ol>
      )}

      <BidForm entries={entries.map((r) => ({ id: r.id, name: `${r.emoji} ${r.name}`, total: r.total }))} entryMin={entryMin / 100} taken={st.taken} />

      <a className="sticky" href={`/#bid?amount=${toTop / 100}`}>👑 Take #1 for {usd(toTop)}</a>

      {toast && <div className="toast" role="status">{eventText(toast)}</div>}
      <NewKing king={top ? { id: top.id, name: top.name, emoji: top.emoji } : null} />
    </>
  );
}
