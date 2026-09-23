import type { Metadata } from "next";
import { activeSponsors, freeSlots, SPONSOR_CENTS, SPONSOR_SLOTS } from "@/lib/sponsors";
import SponsorForm from "./SponsorForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sponsor WhoPaidMost.com", description: "One of two fixed sponsor spots on every page view. Monthly, cancel anytime." };

export default async function SponsorPage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const { ok } = await searchParams;
  const [list, free] = await Promise.all([activeSponsors(), freeSlots()]);
  return (
    <div className="wrap">
      <header className="top"><h1><a href="/">WhoPaidMost<span>.com</span></a></h1><nav className="nav"><a href="/">← Board</a><a href="/stats">Stats</a></nav></header>
      <h2 className="pageh">Sponsor spots</h2>
      {ok ? (
        <p className="sub">✅ Payment received. Your sponsor spot goes live in a few seconds. Stripe emailed your receipt. To cancel later, reply to that email or write <a href="mailto:pay@whopaidmost.com">pay@whopaidmost.com</a>.</p>
      ) : (
        <>
          <p className="sub"><b>{SPONSOR_SLOTS} fixed spots</b>, shown next to the board on desktop and between sections on mobile, on every visit. Not an auction: <b>${SPONSOR_CENTS / 100}/month</b>, flat. Cancel anytime; your spot stays up until the end of the paid month. See live traffic on the <a href="/stats">public stats</a>.</p>
          <p className="filltxt"><b>{free}/{SPONSOR_SLOTS}</b> spots available{list.length ? <> · current: {list.map((s) => s.name).join(", ")}</> : null}</p>
          {free > 0 ? <SponsorForm /> : <p className="note">Both spots are taken. Email <a href="mailto:pay@whopaidmost.com">pay@whopaidmost.com</a> to join the waitlist.</p>}
        </>
      )}
    </div>
  );
}
