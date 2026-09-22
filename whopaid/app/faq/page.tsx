import type { Metadata } from "next";
import { FAQ } from "../faqData";

export const metadata: Metadata = { title: "FAQ — WhoPaidMost.com", description: "How the pay-to-rank leaderboard works." };

export default function FaqPage() {
  return (
    <div className="wrap">
      <header className="top"><h1><a href="/">WhoPaidMost<span>.com</span></a></h1><nav className="nav"><a href="/">← Board</a><a href="/terms">Terms</a></nav></header>
      <h2 className="pageh">Questions</h2>
      <div className="faq">
        {FAQ.map((f, i) => <details key={i} open={i < 3}><summary>{f.q}</summary><p>{f.a}</p></details>)}
      </div>
      <p style={{ marginTop: 28 }}><a className="btn gold" href="/#bid">Get on the board →</a></p>
    </div>
  );
}
