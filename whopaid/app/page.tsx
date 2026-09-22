import { board, stats, SLOTS } from "@/lib/db";
import BidForm from "./BidForm";

export const dynamic = "force-dynamic";

const usd = (c: number) => "$" + Math.round(c / 100).toLocaleString("en-US");
function ago(d: Date) {
  const m = Math.round((Date.now() - new Date(d).getTime()) / 60000);
  if (m < 1) return "just now"; if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export default async function Home() {
  const [rows, s] = await Promise.all([board(), stats()]);
  const toTop = rows[0] ? rows[0].total_cents + 100 : 100;
  const entryMin = rows.length >= SLOTS ? rows[SLOTS - 1].total_cents + 100 : 100;

  return (
    <div className="wrap">
      <header>
        <h1><a href="/">WhoPaidMost.com</a></h1>
        <span style={{ fontSize: 12, color: "var(--mute)" }}>{rows.length}/{SLOTS} spots taken</span>
      </header>
      <p className="rule"><b>Pay more than #1 and you're #1.</b> That's the whole site. Only {SLOTS} spots. Pay more than #{SLOTS} or you're not on it.</p>

      <div className="stats">
        <div className="stat"><div className="n">{usd(s.total)}</div><div className="l">Total paid to be here</div></div>
        <div className="stat"><div className="n">{usd(toTop)}</div><div className="l">Costs to take #1 right now</div></div>
        <div className="stat"><div className="n">{s.bids24}</div><div className="l">Payments in the last 24h</div></div>
      </div>

      <div className="claim">
        <div><strong>Claim #1 for {usd(toTop)}</strong><br /><small>Every dollar is public. No refunds. Ever.</small></div>
        <a className="btn" href={`/#bid?amount=${toTop / 100}`}>Take #1</a>
      </div>

      <ol className="board">
        {Array.from({ length: SLOTS }).map((_, i) => {
          const e = rows[i];
          if (!e) return <li key={i} className="empty">#{i + 1} — open. {usd(i === 0 ? 100 : 100)} gets it.</li>;
          const passCents = i > 0 ? rows[i - 1].total_cents - e.total_cents + 100 : 0;
          return (
            <li key={e.id} className={"row" + (i === 0 ? " first" : "")}>
              <div className="pos">{i + 1}</div>
              <div>
                <div className="name"><a href={`/go/${e.id}`} target="_blank" rel="noopener nofollow">{e.name}</a></div>
                <div className="meta">{e.clicks.toLocaleString("en-US")} clicks · last payment {ago(e.last_bid_at)}</div>
              </div>
              <div className="amt">{usd(e.total_cents)}
                <span className="up">{i > 0
                  ? <a className="btn" style={{ padding: "3px 8px", fontSize: 11, fontWeight: 500, marginTop: 4, background: "transparent", color: "inherit", borderColor: "currentColor" }} href={`/#bid?entry=${e.id}&amount=${passCents / 100}`}>+{usd(passCents)} to pass</a>
                  : "king"}</span>
              </div>
            </li>
          );
        })}
      </ol>

      <BidForm entries={rows.map(r => ({ id: r.id, name: r.name, total: r.total_cents }))} entryMin={entryMin / 100} />

      <footer>
        This is a sponsored listing, not a review. Positions change whenever someone pays more. No refunds.
        Prohibited: adult, gambling, crypto with promised returns, weapons, pharma. <a href="/terms">Terms</a> · <a href="mailto:report@whopaidmost.com">Report an entry</a><br />
        Built in one afternoon. Yes, you can copy it. The crowd is the hard part.
      </footer>
    </div>
  );
}
