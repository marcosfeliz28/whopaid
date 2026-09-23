import { ImageResponse } from "next/og";
import { entryDetail, catLabel } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OG({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const e = await entryDetail(Number(id)).catch(() => null);
  const usd = (c: number) => "$" + Math.round(c / 100).toLocaleString("en-US");
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", background: "#fff", display: "flex", flexDirection: "column", padding: 60, fontFamily: "monospace" }}>
      <div style={{ display: "flex", fontSize: 36, fontWeight: 700 }}>whopaidmost.com</div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 30, background: "#000", color: "#fff", padding: 44, boxShadow: "14px 14px 0 #FFC700" }}>
        <div style={{ display: "flex", color: "#FFC700", fontSize: 30, fontWeight: 700 }}>{e ? (e.rank === 1 ? "#1 · THE KING" : `#${e.rank} · ${catLabel(e.category).toUpperCase()}`) : "WHO PAID MOST?"}</div>
        <div style={{ display: "flex", fontSize: 64, fontWeight: 700, marginTop: 16 }}>{e ? `${e.emoji} ${e.name.slice(0, 24)}` : "Your business?"}</div>
        <div style={{ display: "flex", fontSize: 110, fontWeight: 700, color: "#FFC700", marginTop: 6 }}>{e ? usd(e.total) : "$1"}</div>
      </div>
      <div style={{ display: "flex", fontSize: 30, marginTop: 36 }}>Pay more than #1 and you&apos;re #1.</div>
    </div>,
    { ...size, emoji: "twemoji" }
  );
}
