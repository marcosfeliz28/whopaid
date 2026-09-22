import { liveState } from "@/lib/db";
import Live from "./Live";

export const dynamic = "force-dynamic";

export default async function Home() {
  const initial = await liveState();
  return (
    <div className="wrap">
      <Live initial={initial} />
      <footer>
        This is a sponsored listing, not a review. Positions change whenever someone pays more. No refunds.
        Prohibited: adult, gambling, crypto with promised returns, weapons, pharma. <a href="/terms">Terms</a> · <a href="mailto:report@whopaidmost.com">Report an entry</a>
      </footer>
    </div>
  );
}
