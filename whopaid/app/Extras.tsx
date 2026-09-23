"use client";
import { useEffect, useRef, useState } from "react";
import type { LiveState } from "@/lib/db";

const usd = (c: number) => "$" + Math.round(c / 100).toLocaleString("en-US");
function dur(ms: number) {
  const m = Math.floor(ms / 6e4), h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (d > 0) return `${d}d ${h % 24}h`;
  if (h > 0) return `${h}h ${m % 60}m`;
  return `${Math.max(1, m)}m`;
}
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export const BADGE: Record<string, { t: string; c: string }> = {
  record: { t: "🏆 Record", c: "b-rec" },
  new: { t: "🆕 New", c: "b-new" },
  climber: { t: "📈 Climber", c: "b-up" },
  hot: { t: "🔥 Hot", c: "b-hot" },
  clicks: { t: "🎯 Most clicked", c: "b-hot" },
};

/** Salón de los Reyes */
export function Kings({ kings, longest, now }: { kings: LiveState["kings"]; longest: LiveState["longest"]; now: number }) {
  const [all, setAll] = useState(false);
  if (!kings.length) return null;
  const shown = all ? kings : kings.slice(0, 5);
  return (
    <section className="kings">
      <h3 className="bh">👑 Hall of Kings</h3>
      {longest && (
        <div className="recordbox">
          <span>Longest reign</span>
          <b>{longest.emoji} {longest.name}</b>
          <em>{dur(longest.ms)}{longest.current ? " · still reigning" : ""}</em>
        </div>
      )}
      <ol className="klist">
        {shown.map((k, i) => (
          <li key={i} className={k.end ? "" : "cur"}>
            <span className="kn">{k.emoji} {k.name}</span>
            <span className="kp">took #1 at {usd(k.price)}</span>
            <span className="kd">{k.end ? `reigned ${dur(new Date(k.end).getTime() - new Date(k.start).getTime())}` : `👑 now · ${dur(now - new Date(k.start).getTime())}`}</span>
          </li>
        ))}
      </ol>
      {!all && kings.length > 5 && <button className="ghost small" onClick={() => setAll(true)}>All {kings.length} kings →</button>}
    </section>
  );
}

/** Gráfica: lo que ha costado ser #1 (una sola serie, línea escalonada) */
export function PriceChart({ points, now }: { points: LiveState["topPrice"]; now: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  if (points.length < 2) return null;
  const W = 640, H = 170, L = 8, R = 56, T = 14, B = 26;
  const t0 = new Date(points[0].at).getTime(), t1 = Math.max(now, new Date(points[points.length - 1].at).getTime());
  const max = Math.max(...points.map((p) => p.price)) * 1.12;
  const x = (t: number) => L + ((t - t0) / Math.max(1, t1 - t0)) * (W - L - R);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  let d = "";
  points.forEach((p, i) => {
    const px = x(new Date(p.at).getTime()), py = y(p.price);
    d += i === 0 ? `M${px},${py}` : `H${px}V${py}`;
  });
  d += `H${x(t1)}`;
  const last = points[points.length - 1];
  const first = points[0];
  const growth = first.price > 0 ? Math.round((last.price / first.price - 1) * 100) : 0;
  const onMove = (ev: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const tx = t0 + ((ev.clientX - r.left) / r.width * W - L) / (W - L - R) * (t1 - t0);
    let idx = 0; points.forEach((p, i) => { if (new Date(p.at).getTime() <= tx) idx = i; });
    setHover(idx);
  };
  const hp = hover != null ? points[hover] : null;
  return (
    <section className="pricechart">
      <h3 className="bh">Price to be #1</h3>
      <p className="pc-head"><b>{usd(last.price + 100)}</b> takes the crown right now{growth > 0 ? <> · up <b>{growth}%</b> since the first king</> : null}</p>
      <div className="pc-wrap">
        <svg ref={ref} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Price of #1 over time, from ${usd(first.price)} to ${usd(last.price)}`}
          onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
          <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} className="pc-axis" />
          <path d={d} className="pc-line" />
          <circle cx={x(t1)} cy={y(last.price)} r={5} className="pc-dot" />
          <text x={W - R + 8} y={y(last.price) + 5} className="pc-lab">{usd(last.price)}</text>
          <text x={L} y={H - 6} className="pc-t">{when(first.at)}</text>
          <text x={W - R} y={H - 6} className="pc-t" textAnchor="end">now</text>
          {hp && <line x1={x(new Date(hp.at).getTime())} x2={x(new Date(hp.at).getTime())} y1={T} y2={y(0)} className="pc-cross" />}
          {hp && <circle cx={x(new Date(hp.at).getTime())} cy={y(hp.price)} r={5} className="pc-dot" />}
        </svg>
        {hp && <div className="pc-tip" style={{ left: `${(x(new Date(hp.at).getTime()) / W) * 100}%` }}><b>{usd(hp.price)}</b><span>{when(hp.at)}</span></div>}
      </div>
      <details className="pc-table"><summary>See as table</summary>
        <table><tbody>{points.map((p, i) => <tr key={i}><td>{when(p.at)}</td><td>{usd(p.price)}</td></tr>)}</tbody></table>
      </details>
    </section>
  );
}

/** Celebración cuando cambia el rey: confeti dorado + aviso grande */
export function NewKing({ king }: { king: { id: number; name: string; emoji: string } | null }) {
  const prev = useRef<number | null | undefined>(undefined);
  const [show, setShow] = useState<{ name: string; emoji: string } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const id = king?.id ?? null;
    if (prev.current === undefined) { prev.current = id; return; }
    if (id !== null && id !== prev.current && king) {
      setShow({ name: king.name, emoji: king.emoji });
      setTimeout(() => setShow(null), 5000);
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) burst(canvas.current);
    }
    prev.current = id;
  }, [king?.id]);
  return (
    <>
      <canvas ref={canvas} className="confetti" aria-hidden />
      {show && <div className="newking" role="status"><small>👑 NEW KING</small><b>{show.emoji} {show.name}</b></div>}
    </>
  );
}

function burst(c: HTMLCanvasElement | null) {
  if (!c) return;
  const ctx = c.getContext("2d"); if (!ctx) return;
  const w = (c.width = window.innerWidth), h = (c.height = window.innerHeight);
  const cols = ["#FFC700", "#FFE066", "#000000", "#ffffff", "#E0A800"];
  const parts = Array.from({ length: 160 }, () => ({
    x: w / 2 + (Math.random() - 0.5) * w * 0.4, y: h * 0.35, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4,
    s: 5 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, c: cols[(Math.random() * cols.length) | 0],
  }));
  const t0 = performance.now();
  const step = (t: number) => {
    ctx.clearRect(0, 0, w, h);
    for (const p of parts) {
      p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
      ctx.strokeStyle = "#000"; ctx.lineWidth = 0.5; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.strokeRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore();
    }
    if (t - t0 < 3500) requestAnimationFrame(step); else ctx.clearRect(0, 0, w, h);
  };
  requestAnimationFrame(step);
}
