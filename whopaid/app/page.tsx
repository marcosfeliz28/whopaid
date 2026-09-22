import { liveState } from "@/lib/db";
import Live from "./Live";
import { FAQ } from "./faqData";

export const dynamic = "force-dynamic";

export default async function Home() {
  const initial = await liveState();
  return (
    <div className="wrap">
      <Live initial={initial} />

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

      <footer>
        This is a sponsored listing, not a review. Positions change whenever someone pays more. No refunds.
        Prohibited: adult, gambling, crypto with promised returns, weapons, pharma. <a href="/faq">FAQ</a> · <a href="/terms">Terms</a> · <a href="mailto:report@whopaidmost.com">Report an entry</a>
      </footer>
    </div>
  );
}
