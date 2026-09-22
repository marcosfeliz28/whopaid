import { ImageResponse } from "next/og";
import { board, stats } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OG() {
  const [rows, s] = await Promise.all([board(), stats()]);
  const usd = (c: number) => "$" + Math.round(c / 100).toLocaleString("en-US");
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", background: "#fff", color: "#000", display: "flex", flexDirection: "column", padding: 56, fontFamily: "monospace" }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 40, fontWeight: 700, borderBottom: "6px solid #000", paddingBottom: 12 }}>
        <span>WhoPaidMost.com</span><span>{usd(s.total)} paid to be here</span>
      </div>
      <div style={{ fontSize: 30, marginTop: 20 }}>Pay more than #1 and you're #1. Only 100 spots.</div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 24, fontSize: 36 }}>
        {rows.slice(0, 5).map((e, i) => (
          <div key={e.id} style={{ display: "flex", justifyContent: "space-between", padding: "10px 16px", background: i === 0 ? "#000" : "transparent", color: i === 0 ? "#fff" : "#000", borderBottom: "2px solid #000" }}>
            <span>{i + 1}. {e.name}</span><span style={{ fontWeight: 700 }}>{usd(e.total_cents)}</span>
          </div>
        ))}
        {rows.length === 0 && <div style={{ padding: 16 }}>#1 is empty. $1 takes it.</div>}
      </div>
    </div>,
    size
  );
}
