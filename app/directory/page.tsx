"use client";
import { useEffect, useMemo, useState } from "react";
import Shell from "@/components/Shell";
import { Stars, inputStyle, THEME } from "@/components/ui";
import { Badges } from "@/components/Badges";
import { CATS, catOf, fetchBusinesses, fetchRatings, isTrusted, type Business, type Rating } from "@/lib/directory";
import type { Lang } from "@/lib/i18n";

const PINK = "#9d174d";

function Card({ b, r, lang }: { b: Business; r?: Rating; lang: Lang }) {
  const c = catOf(b.category);
  return (
    <a href={`/directory/${b.id}`} style={{ textDecoration: "none", color: "inherit", background: "#fff", borderRadius: 16, padding: 16, boxShadow: "0 4px 14px rgba(0,0,0,0.06)", borderTop: `4px solid ${PINK}`, display: "block" }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
        <span style={{ background: "#fce7f3", color: PINK, borderRadius: 20, padding: "3px 9px", fontSize: 11, fontWeight: 800 }}>{c[1]} {lang === "mm" ? c[3] : c[2]}</span>
        <Badges b={b} r={r} lang={lang} />
      </div>
      <div style={{ fontWeight: 800, fontSize: 15, overflowWrap: "anywhere" }}>{b.name}</div>
      <div style={{ color: "#888", fontSize: 12, margin: "2px 0 6px" }}>📍 {[b.city, b.country].filter(Boolean).join(", ")}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#667" }}>
        <Stars value={r?.avg || 0} size={14} /> {r ? `${r.avg.toFixed(1)} · ${r.count}` : lang === "mm" ? "အဆင့်သတ်မှတ်ချက်မရှိသေး" : "No ratings yet"}
      </div>
    </a>
  );
}

function Directory({ lang }: { lang: Lang }) {
  const [list, setList] = useState<Business[] | null>(null);
  const [ratings, setRatings] = useState<Record<string, Rating>>({});
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [city, setCity] = useState("");
  const [err, setErr] = useState("");
  const mm = lang === "mm";
  useEffect(() => { fetchBusinesses().then(setList).catch((e) => { setErr(e.message); setList([]); }); fetchRatings().then(setRatings).catch(() => {}); }, []);
  const cities = useMemo(() => Array.from(new Set((list || []).map((b) => b.city.trim()).filter(Boolean))).sort(), [list]);
  const shown = useMemo(() => (list || []).filter((b) =>
    (!cat || b.category === cat) && (!city || b.city.trim() === city) &&
    (!q || (b.name + " " + b.description + " " + b.city).toLowerCase().includes(q.toLowerCase()))), [list, cat, city, q]);
  const top = useMemo(() => (list || []).filter((b) => isTrusted(ratings[b.id])).sort((a, b) => ratings[b.id].avg - ratings[a.id].avg).slice(0, 6), [list, ratings]);
  return <>
    <div style={{ background: "linear-gradient(135deg,#fdf2f8,#fff7ed)", borderRadius: 20, padding: "20px 18px", marginBottom: 16 }}>
      <h1 style={{ margin: 0, color: PINK, fontSize: 24 }}>🏪 {mm ? "မြန်မာလုပ်ငန်းလမ်းညွှန်" : "Myanmar Business Directory"}</h1>
      <p style={{ margin: "6px 0 12px", color: "#555", fontSize: 14, lineHeight: 1.6 }}>{mm ? "မြန်မာပိုင် စားသောက်ဆိုင်၊ ဆိုင်များနှင့် ဝန်ဆောင်မှုများကို ရှာပါ၊ အဆင့်သတ်မှတ်ပါ။ အခမဲ့ စာရင်းသွင်းနိုင်သည်။" : "Find and rate Myanmar-owned restaurants, shops and services. Listing your business is free."}</p>
      <a href="/directory/register" style={{ display: "inline-block", background: PINK, color: "#fff", borderRadius: 12, padding: "10px 16px", fontWeight: 800, textDecoration: "none", fontSize: 14 }}>➕ {mm ? "သင့်လုပ်ငန်းကို စာရင်းသွင်းပါ" : "Add your business"}</a>
    </div>
    {top.length > 0 && <>
      <h2 style={{ fontSize: 16, color: "#92400e", margin: "0 0 8px" }}>⭐ {mm ? "အဆင့်အမြင့်ဆုံး" : "Top rated"}</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(230px,1fr))", gap: 12, marginBottom: 18 }}>{top.map((b) => <Card key={b.id} b={b} r={ratings[b.id]} lang={lang} />)}</div>
    </>}
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
      <input style={{ ...inputStyle, flex: "2 1 220px" }} placeholder={mm ? "🔍 အမည် သို့မဟုတ် စကားလုံးဖြင့် ရှာပါ" : "🔍 Search by name or word"} value={q} onChange={(e) => setQ(e.target.value)} />
      <select style={{ ...inputStyle, flex: "1 1 150px" }} value={city} onChange={(e) => setCity(e.target.value)}>
        <option value="">{mm ? "မြို့အားလုံး" : "All cities"}</option>
        {cities.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
    </div>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
      {[["", "🏪", "All", "အားလုံး"] as [string, string, string, string], ...CATS].map(([k, ic, en, my]) => (
        <button key={k || "all"} onClick={() => setCat(k)} style={{ border: "none", borderRadius: 16, padding: "6px 12px", fontSize: 12, fontWeight: 800, cursor: "pointer", background: cat === k ? PINK : "#fce7f3", color: cat === k ? "#fff" : PINK }}>{ic} {mm ? my : en}</button>
      ))}
    </div>
    {err && <p style={{ color: THEME.red }}>{err}</p>}
    {list === null ? <p>…</p> : shown.length === 0 ? <p style={{ color: "#777" }}>{mm ? "မတွေ့ပါ။" : "Nothing found yet."}</p> :
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(230px,1fr))", gap: 12 }}>{shown.map((b) => <Card key={b.id} b={b} r={ratings[b.id]} lang={lang} />)}</div>}
    <p style={{ fontSize: 11, color: "#999", marginTop: 24, lineHeight: 1.6 }}>{mm ? "MyanNet သည် လုပ်ငန်းများ၏ အရည်အသွေးကို အာမမခံပါ။ ✅ သည် ပိုင်ရှင်ကိုယ်တိုင် စီမံကြောင်း အတည်ပြုခြင်းသာ ဖြစ်သည်။" : "MyanNet does not vouch for any business. ✅ Verified owner only means we confirmed the page is run by the owner. Ratings are from community members."} <a href="/terms" style={{ color: "#999" }}>Terms</a></p>
  </>;
}

export default function Page() { return <Shell section="directory">{(lang) => <Directory lang={lang} />}</Shell>; }
