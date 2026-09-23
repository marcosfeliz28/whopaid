import { entryDetail } from "@/lib/db";

export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

// Insignia para poner en la web del negocio: "WhoPaidMost · #3"
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const e = await entryDetail(Number(String(id).replace(/\.svg$/, ""))).catch(() => null);
  const rank = e ? (e.onBoard ? `#${e.rank}` : "listed") : "—";
  const king = e?.rank === 1;
  const label = "WhoPaidMost";
  const value = king ? `👑 #1` : rank;
  const w1 = 104, w2 = Math.max(44, 14 + value.length * 9);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w1 + w2}" height="28" role="img" aria-label="${esc(label)} ${esc(value)}">
<title>${esc(e ? `${e.name} is ${rank} on WhoPaidMost.com` : "WhoPaidMost.com")}</title>
<rect width="${w1 + w2}" height="28" rx="4" fill="#000"/>
<rect x="${w1}" width="${w2}" height="28" rx="4" fill="#FFC700"/><rect x="${w1}" width="6" height="28" fill="#FFC700"/>
<text x="10" y="18.5" fill="#fff" font-family="Helvetica,Arial,sans-serif" font-size="13" font-weight="700">${label}</text>
<text x="${w1 + w2 / 2}" y="18.5" fill="#000" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="13" font-weight="700">${esc(value)}</text>
</svg>`;
  return new Response(svg, { headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=300" } });
}
