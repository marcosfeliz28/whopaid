import type { Sponsor } from "@/lib/sponsors";
import { SPONSOR_CENTS } from "@/lib/sponsors";

const price = `$${SPONSOR_CENTS / 100}/mo`;

function Card({ s }: { s: Sponsor | null }) {
  if (!s) return (
    <a className="spon empty" href="/sponsor">
      <small>SPONSOR SPOT · OPEN</small>
      <b>Your brand here</b>
      <span>Fixed spot, every page view. {price}. Cancel anytime.</span>
      <em>Get this spot →</em>
    </a>
  );
  return (
    <a className="spon" href={s.url} target="_blank" rel="noopener sponsored">
      <small>SPONSOR</small>
      <b>{s.emoji ? `${s.emoji} ` : ""}{s.name}</b>
      {s.tagline && <span>{s.tagline}</span>}
      <em>{s.host} →</em>
    </a>
  );
}

/** 2 espacios fijos: a los lados en pantallas grandes, en fila en el teléfono */
export default function Sponsors({ list, slots, variant }: { list: Sponsor[]; slots: number; variant: "rails" | "inline" }) {
  const cells = Array.from({ length: slots }, (_, i) => list[i] ?? null);
  if (variant === "rails") return (
    <>
      <aside className="rail left" aria-label="Sponsor"><Card s={cells[0]} /></aside>
      <aside className="rail right" aria-label="Sponsor"><Card s={cells[1] ?? null} /></aside>
    </>
  );
  return <div className="spons-inline" aria-label="Sponsors">{cells.map((s, i) => <Card key={i} s={s} />)}</div>;
}
