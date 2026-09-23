"use client";
import { useState } from "react";

export default function AdminActions({ id, kind, hidden }: { id: number; kind: "payment" | "entry" | "sponsor"; hidden?: boolean }) {
  const [busy, setBusy] = useState(false);
  async function act(action: string) {
    setBusy(true);
    // El navegador reenvía la autenticación Basic ya introducida.
    await fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, id }) });
    window.location.reload();
  }
  if (kind === "payment") return <>
    <button disabled={busy} onClick={() => act("approve")}>Approve</button>{" "}
    <button className="ghost" disabled={busy} onClick={() => act("reject")}>Reject</button>
  </>;
  const pre = kind === "sponsor" ? "sponsor-" : "";
  return <button className="ghost" disabled={busy} onClick={() => act(pre + (hidden ? "unhide" : "hide"))}>{hidden ? "Show" : "Hide"}</button>;
}
