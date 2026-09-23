import { liveState } from "@/lib/db";
import Live from "./Live";
import { FAQ } from "./faqData";
import { activeSponsors, SPONSOR_SLOTS } from "@/lib/sponsors";
import Sponsors from "./Sponsors";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [initial, spons] = await Promise.all([liveState(), activeSponsors().catch(() => [])]);
  return (
    <div className="wrap">
      <Sponsors list={spons} slots={SPONSOR_SLOTS} variant="rails" />
      <Live initial={initial} sponsors={<Sponsors list={spons} slots={SPONSOR_SLOTS} variant="inline" />} />

      <section id="how" className="how">
        <h3 className="bh">How it works</h3>
        <ol>
          <li><b>Pick your spot.</b> $1 gets you on the board. $1 more than someone passes them.</li>
          <li><b>Pay once.</b> Card or Zelle. Your listing appears in seconds with your logo, pitch and link.</li>
          <li><b>Defend it.</b> If someone passes you, we email you the exact amount to take it back.</li>
        </ol>
      </section>

      <section className="faq">
        <h3 className="bh">Questions</h3>
        {FAQ.slice(0, 5).map((f, i) => <details key={i}><summary>{f.q}</summary><p>{f.a}</p></details>)}
        <p><a href="/faq">All questions →</a></p>
      </section>

      <section className="trust">
        <h3 className="bh">Why you can trust this</h3>
        <div className="tgrid">
          <div><b>🔒 Paid through Stripe</b><span>Card data never touches our servers. Same processor as Amazon and Shopify.</span></div>
          <div><b>📒 Public ledger</b><span>Every dollar is listed on the <a href="/payments">payment ledger</a>. Nothing hidden.</span></div>
          <div><b>🧾 Instant receipt</b><span>Stripe emails your receipt. Shows as WHOPAIDMOST.COM on your statement.</span></div>
          <div><b>⚡ Live in seconds</b><span>Your listing appears on the board right after payment, with your own shareable page.</span></div>
          <div><b>📈 Real clicks</b><span>Every click on your link is counted and shown next to your name.</span></div>
          <div><b>✉️ Real humans</b><span><a href="mailto:pay@whopaidmost.com">pay@whopaidmost.com</a> · reply within 24h.</span></div>
        </div>
      </section>

      <footer>
        This is a sponsored listing, not a review. Positions change whenever someone pays more. No refunds.
        Prohibited: adult, gambling, crypto with promised returns, weapons, pharma. <a href="/faq">FAQ</a> · <a href="/payments">Payment ledger</a> · <a href="/stats">Stats</a> · <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a> · <a href="mailto:pay@whopaidmost.com">pay@whopaidmost.com</a> · <a href="mailto:report@whopaidmost.com">Report an entry</a>
      </footer>
    </div>
  );
}
