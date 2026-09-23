"use client";
import { useState } from "react";

export default function Embed({ code, img }: { code: string; img: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="embed">
      <img src={img} alt="WhoPaidMost badge" height={28} style={{ alignSelf: "flex-start" }} />
      <textarea readOnly value={code} onFocus={(e) => e.currentTarget.select()} aria-label="Badge code" />
      <button type="button" className="ghost small" style={{ alignSelf: "flex-start" }}
        onClick={async () => { try { await navigator.clipboard.writeText(code); setOk(true); setTimeout(() => setOk(false), 2000); } catch {} }}>
        {ok ? "Copied ✓" : "Copy code"}
      </button>
    </div>
  );
}
