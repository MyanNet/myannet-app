"use client";
import { useEffect, useState } from "react";
import * as dir from "@/lib/directory";
import { contactLinks } from "./Listings";

// Admin: pending ownership claims (with the code to send), and the list of verified owners.
export default function DirectoryAdmin() {
  const [claims, setClaims] = useState<dir.PendingClaim[]>([]);
  const [verified, setVerified] = useState<dir.Business[]>([]);
  const [err, setErr] = useState("");
  const load = () => {
    dir.adminPendingClaims().then(setClaims).catch((e) => setErr(e.message));
    dir.adminVerifiedList().then(setVerified).catch(() => {});
  };
  useEffect(load, []);
  const box: React.CSSProperties = { background: "#fff", border: "1px solid #fbcfe8", borderRadius: 12, padding: 14, marginBottom: 10 };
  const btn = (bg: string): React.CSSProperties => ({ background: bg, color: "#fff", border: "none", borderRadius: 8, padding: "6px 12px", fontWeight: 700, cursor: "pointer", fontSize: 12, marginRight: 8 });
  return (
    <div>
      <h2 style={{ color: "#9d174d", fontSize: 18 }}>🏪 Business claims</h2>
      <p style={{ fontSize: 12, color: "#666", lineHeight: 1.6 }}>Send the code ONLY to the business&apos;s own Facebook page (Messenger) or its public phone — never to the person who claimed. Check the page looks real and active first.</p>
      {err && <p style={{ color: "#c0392b" }}>{err}</p>}
      {!claims.length && !err && <p style={{ fontSize: 13 }}>No pending claims.</p>}
      {claims.map((c) => (
        <div key={c.claim_id} style={box}>
          <div style={{ fontSize: 12, color: "#888" }}>{new Date(c.created_at).toLocaleString()} · by {c.claimant_name}</div>
          <div style={{ fontWeight: 800, margin: "4px 0" }}><a href={`/directory/${c.business_id}`}>{c.business_name}</a></div>
          <div style={{ fontSize: 13, color: "#555" }}>Note: {c.note || "—"}</div>
          <div style={{ fontSize: 13, margin: "6px 0" }}>
            {c.social_url ? <a href={c.social_url} target="_blank" rel="noopener noreferrer">{c.social_url}</a> : <i>No page link</i>}
            {contactLinks(c.contact || {}).map(([n, , href]) => <a key={n} href={href} style={{ marginLeft: 8 }}>{n}</a>)}
          </div>
          <div style={{ fontSize: 20, fontWeight: 900, letterSpacing: 4, background: "#fdf2f8", borderRadius: 8, padding: "6px 10px", display: "inline-block", margin: "4px 0 8px" }}>{c.code}</div>
          <div><button style={btn("#c0392b")} onClick={async () => { await dir.adminRejectClaim(c.claim_id); load(); }}>Reject claim</button></div>
        </div>
      ))}
      {verified.length > 0 && <>
        <h3 style={{ color: "#166534", fontSize: 15 }}>✅ Verified owners ({verified.length})</h3>
        {verified.map((b) => (
          <div key={b.id} style={{ ...box, borderColor: "#bbf7d0", display: "flex", alignItems: "center", gap: 8 }}>
            <a href={`/directory/${b.id}`} style={{ flex: 1, fontWeight: 700 }}>{b.name}</a>
            <button style={btn("#c0392b")} onClick={async () => { await dir.adminRemoveBadge(b.id); load(); }}>Remove badge</button>
            <button style={btn("#555")} onClick={async () => { await dir.adminSetStatus(b.id, "hidden"); load(); }}>Hide</button>
          </div>
        ))}
      </>}
    </div>
  );
}
