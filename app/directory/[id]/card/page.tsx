"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import QRCode from "qrcode";
import { getBusiness, type Business } from "@/lib/directory";

// Printable "Rate us on MyanNet" card for the counter or the door.
export default function Card() {
  const { id } = useParams<{ id: string }>();
  const [b, setB] = useState<Business | null>(null);
  const [qr, setQr] = useState("");
  const url = `https://www.myannet.app/directory/${id}`;
  useEffect(() => {
    getBusiness(id).then(setB).catch(() => {});
    QRCode.toDataURL(url, { width: 520, margin: 1, color: { dark: "#3b0a24", light: "#ffffff" } }).then(setQr);
  }, [id, url]);
  return (
    <div style={{ fontFamily: "'Segoe UI',system-ui,sans-serif", background: "#f3f4f6", minHeight: "100vh", padding: 20 }}>
      <style>{`@media print { .noprint { display:none } body { background:#fff } .sheet { box-shadow:none !important } }`}</style>
      <div className="noprint" style={{ maxWidth: 420, margin: "0 auto 12px", display: "flex", gap: 10 }}>
        <a href={`/directory/${id}`} style={{ color: "#9d174d", fontWeight: 800, textDecoration: "none" }}>← Back</a>
        <span style={{ flex: 1 }} />
        <button onClick={() => window.print()} style={{ background: "#9d174d", color: "#fff", border: "none", borderRadius: 10, padding: "8px 14px", fontWeight: 800, cursor: "pointer" }}>🖨️ Print</button>
      </div>
      <div className="sheet" style={{ maxWidth: 420, margin: "0 auto", background: "#fff", borderRadius: 22, padding: "28px 26px", textAlign: "center", boxShadow: "0 10px 30px rgba(0,0,0,0.12)", border: "3px solid #fbcfe8" }}>
        <div style={{ fontSize: 15, fontWeight: 900, color: "#1b5e20" }}>🇲🇲 MyanNet</div>
        <div style={{ fontSize: 28, fontWeight: 900, color: "#9d174d", margin: "10px 0 2px" }}>⭐ Rate us!</div>
        <div style={{ fontSize: 20, fontWeight: 800, color: "#9d174d" }}>ကျွန်ုပ်တို့ကို အဆင့်သတ်မှတ်ပေးပါ</div>
        <div style={{ fontSize: 17, fontWeight: 800, margin: "12px 0", color: "#222", overflowWrap: "anywhere" }}>{b?.name || " "}</div>
        {qr && <img src={qr} alt="QR code" style={{ width: 260, height: 260 }} />}
        <div style={{ fontSize: 13, color: "#555", marginTop: 10, lineHeight: 1.6 }}>Scan with your phone camera · ဖုန်းကင်မရာဖြင့် စကင်ဖတ်ပါ</div>
        <div style={{ fontSize: 12, color: "#888", marginTop: 6 }}>myannet.app/directory</div>
      </div>
    </div>
  );
}
