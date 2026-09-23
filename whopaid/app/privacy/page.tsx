import type { Metadata } from "next";
export const metadata: Metadata = { title: "Privacy — WhoPaidMost.com" };

export default function Privacy() {
  return (
    <div className="wrap prose">
      <h1>Privacy</h1>
      <p>Short version: we keep only what we need to run the board, and we never sell it.</p>
      <h2>What we store</h2>
      <p>For each listing: business name, link, category, country, message and emoji (all public). For each payment: amount, date, method and the email you paid with (private, used for receipts and “you were passed” alerts).</p>
      <h2>Cards</h2>
      <p>Card payments are processed by Stripe. Your card number never reaches our servers. Zelle payments are matched manually using the reference code.</p>
      <h2>Visitors</h2>
      <p>Your browser stores a random ID so we can count live visitors. It contains nothing about you. We use the X (Twitter) advertising pixel to measure our ads. Clicks on listings pass through our server so we can count them.</p>
      <h2>Your choices</h2>
      <p>Reply “stop” to any alert email and we stop. To remove your data or listing, email <a href="mailto:report@whopaidmost.com">report@whopaidmost.com</a>. Payments are non-refundable (see <a href="/terms">Terms</a>).</p>
      <h2>Contact</h2>
      <p>Payments: <a href="mailto:pay@whopaidmost.com">pay@whopaidmost.com</a> · Reports and privacy: <a href="mailto:report@whopaidmost.com">report@whopaidmost.com</a></p>
      <p><a href="/">← Back to the board</a></p>
    </div>
  );
}
