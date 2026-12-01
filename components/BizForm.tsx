"use client";
import { useState } from "react";
import type { Lang } from "@/lib/i18n";
import { CATS, type BusinessInput } from "@/lib/directory";
import { inputStyle, Btn, THEME } from "./ui";

export const EMPTY: BusinessInput = { name: "", category: "restaurant", city: "", country: "", hours: "", description: "", contact: {}, social_url: "" };

export default function BizForm({ lang, initial, onSave, saveLabel }: { lang: Lang; initial: BusinessInput; onSave: (b: BusinessInput) => Promise<void>; saveLabel: string }) {
  const [b, setB] = useState<BusinessInput>(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const mm = lang === "mm";
  const set = (k: keyof BusinessInput, v: string) => setB({ ...b, [k]: v });
  const setC = (k: string, v: string) => setB({ ...b, contact: { ...b.contact, [k]: v } });
  const label = (en: string, my: string) => <div style={{ fontSize: 12, fontWeight: 800, color: THEME.greenText, margin: "12px 0 4px" }}>{mm ? my : en}</div>;
  const ok = b.name.trim().length >= 2 && b.city.trim() && (!b.social_url.trim() || /^https:\/\//.test(b.social_url.trim()));
  return (
    <div>
      {label("Business name *", "လုပ်ငန်းအမည် *")}
      <input style={inputStyle} value={b.name} maxLength={120} onChange={(e) => set("name", e.target.value)} />
      {label("Type", "အမျိုးအစား")}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {CATS.map(([k, ic, en, my]) => (
          <button key={k} onClick={() => set("category", k)} style={{ border: `1px solid ${b.category === k ? THEME.green : THEME.border}`, background: b.category === k ? THEME.greenSoft : "#fff", borderRadius: 16, padding: "5px 10px", fontSize: 12, cursor: "pointer", fontWeight: 700 }}>{ic} {mm ? my : en}</button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <div style={{ flex: 1 }}>{label("City *", "မြို့ *")}<input style={inputStyle} value={b.city} maxLength={80} onChange={(e) => set("city", e.target.value)} placeholder="Bangkok / Fort Wayne / Yangon" /></div>
        <div style={{ flex: 1 }}>{label("Country", "နိုင်ငံ")}<input style={inputStyle} value={b.country} maxLength={60} onChange={(e) => set("country", e.target.value)} /></div>
      </div>
      {label("Opening hours", "ဖွင့်ချိန်")}
      <input style={inputStyle} value={b.hours} maxLength={160} onChange={(e) => set("hours", e.target.value)} placeholder="Mon–Sat 10am–9pm" />
      {label("About the business", "လုပ်ငန်းအကြောင်း")}
      <textarea style={{ ...inputStyle, minHeight: 90 }} value={b.description} maxLength={2000} onChange={(e) => set("description", e.target.value)} />
      {label("Facebook page or website (https://…)", "Facebook စာမျက်နှာ / ဝက်ဘ်ဆိုက် (https://…)")}
      <input style={inputStyle} value={b.social_url} onChange={(e) => set("social_url", e.target.value)} placeholder="https://facebook.com/yourshop" />
      {label("Contact", "ဆက်သွယ်ရန်")}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        {(["phone", "viber", "whatsapp", "telegram", "facebook", "tiktok"] as const).map((k) => (
          <input key={k} style={inputStyle} placeholder={k[0].toUpperCase() + k.slice(1)} value={b.contact[k] || ""} onChange={(e) => setC(k, e.target.value)} />
        ))}
      </div>
      {err && <p style={{ color: THEME.red, fontSize: 13 }}>{err}</p>}
      <div style={{ marginTop: 14 }}>
        <Btn bg={THEME.green} disabled={!ok || busy} onClick={async () => { setBusy(true); setErr(""); try { await onSave(b); } catch (e) { setErr((e as Error).message); } setBusy(false); }}>{busy ? "…" : saveLabel}</Btn>
      </div>
    </div>
  );
}
