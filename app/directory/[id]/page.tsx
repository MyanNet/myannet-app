"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Shell from "@/components/Shell";
import BizForm from "@/components/BizForm";
import { Badges } from "@/components/Badges";
import { ReviewBar } from "@/components/Reviews";
import { contactLinks } from "@/components/Listings";
import { Btn, inputStyle, THEME } from "@/components/ui";
import { useApp } from "@/lib/ctx";
import * as dir from "@/lib/directory";
import type { Lang } from "@/lib/i18n";
import type { AppUser } from "@/lib/store";

const PINK = "#9d174d";

function Owner({ b, user, lang, reload }: { b: dir.Business; user: AppUser; lang: Lang; reload: () => void }) {
  const mm = lang === "mm";
  const [claim, setClaim] = useState<{ status: string; attempts: number } | null | undefined>(undefined);
  const [note, setNote] = useState("");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const load = useCallback(() => { dir.myClaim(b.id, user).then(setClaim).catch(() => setClaim(null)); }, [b.id, user]);
  useEffect(load, [load]);
  if (b.verified_owner || claim === undefined) return null;
  const box: React.CSSProperties = { background: "#f0fdf4", border: `1px solid ${THEME.border}`, borderRadius: 14, padding: 14, marginTop: 14, fontSize: 13, lineHeight: 1.6 };
  if (claim?.status === "pending") return (
    <div style={box}>
      <b>{mm ? "✅ ပိုင်ရှင်အတည်ပြုရန်" : "✅ Get your Verified owner badge"}</b>
      <p style={{ margin: "4px 0 8px" }}>{mm ? "MyanNet မှ ဤလုပ်ငန်း၏ Facebook စာမျက်နှာ သို့မဟုတ် ဖုန်းသို့ ကုဒ် ၆ လုံး ပို့ပါမည် (များသောအားဖြင့် ၁–၂ ရက်)။ ရလျှင် ဤနေရာတွင် ရိုက်ထည့်ပါ။" : "MyanNet will send a 6-digit code to this business's own Facebook page or phone (usually within 1–2 days). When you get it, type it here."}</p>
      <div style={{ display: "flex", gap: 8 }}>
        <input style={{ ...inputStyle, maxWidth: 160, letterSpacing: 4, fontWeight: 800 }} inputMode="numeric" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456" />
        <Btn bg={THEME.green} style={{ width: "auto", padding: "10px 16px" }} disabled={code.replace(/\D/g, "").length !== 6} onClick={async () => {
          setMsg(""); try { const ok = await dir.verifyCode(b.id, code); if (ok) reload(); else { setMsg(mm ? "ကုဒ်မမှန်ပါ။" : "That code doesn't match."); load(); } } catch (e) { setMsg((e as Error).message); }
        }}>{mm ? "အတည်ပြု" : "Verify"}</Btn>
      </div>
      {msg && <p style={{ color: THEME.red, margin: "6px 0 0" }}>{msg}</p>}
    </div>
  );
  if (b.owner_id && b.owner_id !== user.id) return null;
  return (
    <div style={box}>
      <b>{mm ? "ဤလုပ်ငန်းသည် သင့်လုပ်ငန်းလား?" : "Is this your business?"}</b>
      <p style={{ margin: "4px 0 8px" }}>{mm ? "ပိုင်ရှင်အဖြစ် တောင်းဆိုပါ။ MyanNet မှ လုပ်ငန်း၏ Facebook သို့မဟုတ် ဖုန်းသို့ ကုဒ်ပို့၍ အတည်ပြုပါမည်။" : "Claim it. We'll confirm by sending a code to the business's own Facebook page or phone."}</p>
      <input style={inputStyle} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={mm ? "သင့်အမည်/ရာထူး (ဥပမာ ပိုင်ရှင်)" : "Your name and role (e.g. owner)"} />
      <div style={{ marginTop: 8 }}><Btn bg={THEME.green} disabled={!note.trim()} onClick={async () => { try { await dir.claimBusiness(user, b.id, note); load(); } catch (e) { setMsg((e as Error).message); } }}>{mm ? "တောင်းဆိုမည်" : "Claim this page"}</Btn></div>
      {msg && <p style={{ color: THEME.red }}>{msg}</p>}
    </div>
  );
}

function Detail({ lang, user }: { lang: Lang; user: AppUser | null }) {
  const { id } = useParams<{ id: string }>();
  const { openLogin } = useApp();
  const [b, setB] = useState<dir.Business | null | undefined>(undefined);
  const [r, setR] = useState<dir.Rating | undefined>();
  const [edit, setEdit] = useState(false);
  const [fresh, setFresh] = useState(false);
  const mm = lang === "mm";
  const load = useCallback(() => { dir.getBusiness(id).then(setB).catch(() => setB(null)); dir.fetchRatings().then((m) => setR(m[id])).catch(() => {}); }, [id]);
  useEffect(() => { load(); setFresh(new URLSearchParams(window.location.search).has("new")); }, [load]);
  if (b === undefined) return <p>…</p>;
  if (!b) return <p>{mm ? "မတွေ့ပါ။" : "This page was not found."} <a href="/directory">← {mm ? "လမ်းညွှန်" : "Directory"}</a></p>;
  const c = dir.catOf(b.category);
  const isOwner = !!user && b.owner_id === user.id;
  const canEdit = isOwner || !!user?.is_admin;
  return (
    <div style={{ maxWidth: 680 }}>
      <a href="/directory" style={{ color: PINK, fontWeight: 800, textDecoration: "none", fontSize: 13 }}>← {mm ? "လုပ်ငန်းလမ်းညွှန်" : "Business Directory"}</a>
      {fresh && <div style={{ background: "#dcfce7", borderRadius: 12, padding: 12, margin: "10px 0", fontSize: 13 }}>🎉 {mm ? "သင့်စာမျက်နှာ ပေါ်ပါပြီ။ အောက်တွင် ✅ ပိုင်ရှင်အတည်ပြုရန် ကြည့်ပါ။" : "Your page is live. See below for getting your ✅ Verified owner badge."}</div>}
      <div style={{ background: "#fff", borderRadius: 18, padding: 20, marginTop: 10, boxShadow: "0 4px 14px rgba(0,0,0,0.06)", borderTop: `5px solid ${PINK}` }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
          <span style={{ background: "#fce7f3", color: PINK, borderRadius: 20, padding: "3px 9px", fontSize: 11, fontWeight: 800 }}>{c[1]} {mm ? c[3] : c[2]}</span>
          <Badges b={b} r={r} lang={lang} />
          {b.status === "hidden" && <span style={{ background: "#eee", borderRadius: 20, padding: "3px 9px", fontSize: 11, fontWeight: 800 }}>Hidden</span>}
        </div>
        <h1 style={{ margin: "0 0 4px", fontSize: 22, overflowWrap: "anywhere" }}>{b.name}</h1>
        <div style={{ color: "#777", fontSize: 13 }}>📍 {[b.city, b.country].filter(Boolean).join(", ")}{b.hours && <> · 🕒 {b.hours}</>}</div>
        {b.description && <p style={{ whiteSpace: "pre-wrap", fontSize: 14, color: "#444", lineHeight: 1.7, overflowWrap: "anywhere" }}>{b.description}</p>}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
          {b.social_url && <a href={b.social_url} target="_blank" rel="noopener noreferrer nofollow" style={{ background: "#1877f2", color: "#fff", borderRadius: 10, padding: "7px 12px", fontSize: 12, fontWeight: 800, textDecoration: "none" }}>🌐 {mm ? "စာမျက်နှာ" : "Page / website"}</a>}
          {contactLinks(b.contact || {}).map(([n, col, href]) => <a key={n} href={href} target="_blank" rel="noopener noreferrer nofollow" style={{ background: col, color: "#fff", borderRadius: 10, padding: "7px 12px", fontSize: 12, fontWeight: 800, textDecoration: "none" }}>{n}</a>)}
        </div>
        {b.source_url && !b.verified_owner && <div style={{ fontSize: 11, color: "#999", marginTop: 10 }}>{mm ? "အများပြည်သူ ပို့စ်မှ ကူးယူထားသည် · " : "Added from a public post · "}<a href={b.source_url} target="_blank" rel="noopener noreferrer nofollow" style={{ color: "#999" }}>🔗 {mm ? "မူရင်း" : "original"}</a></div>}
        <ReviewBar id={dir.reviewKey(b.id)} title={b.name} />
        {!user && !b.verified_owner && <p style={{ fontSize: 12, color: "#777", marginTop: 12 }}>{mm ? "ဤလုပ်ငန်း၏ ပိုင်ရှင်လား? " : "Own this business? "}<button onClick={openLogin} style={{ background: "none", border: "none", color: THEME.green, fontWeight: 800, cursor: "pointer", padding: 0 }}>{mm ? "ဝင်၍ တောင်းဆိုပါ" : "Log in to claim it"}</button></p>}
        {user && <Owner b={b} user={user} lang={lang} reload={load} />}
        {canEdit && <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
          <button onClick={() => setEdit(!edit)} style={{ border: `1px solid ${THEME.border}`, background: "#fff", borderRadius: 10, padding: "7px 12px", fontWeight: 800, cursor: "pointer", fontSize: 12 }}>✏️ {mm ? "ပြင်ရန်" : "Edit page"}</button>
          <a href={`/directory/${b.id}/card`} style={{ border: `1px solid ${THEME.border}`, background: "#fff", borderRadius: 10, padding: "7px 12px", fontWeight: 800, fontSize: 12, textDecoration: "none", color: "#333" }}>🖨️ {mm ? "QR ကတ် ထုတ်ရန်" : "Print \"Rate us\" QR card"}</a>
          {user?.is_admin && <button onClick={async () => { await dir.adminSetStatus(b.id, b.status === "hidden" ? "active" : "hidden"); load(); }} style={{ border: "none", background: "#555", color: "#fff", borderRadius: 10, padding: "7px 12px", fontWeight: 800, cursor: "pointer", fontSize: 12 }}>{b.status === "hidden" ? "Admin: show" : "Admin: hide"}</button>}
          {user?.is_admin && b.verified_owner && <button onClick={async () => { await dir.adminRemoveBadge(b.id); load(); }} style={{ border: "none", background: THEME.red, color: "#fff", borderRadius: 10, padding: "7px 12px", fontWeight: 800, cursor: "pointer", fontSize: 12 }}>Admin: remove ✅</button>}
        </div>}
        {edit && canEdit && <div style={{ marginTop: 10 }}><BizForm lang={lang} saveLabel={mm ? "သိမ်းမည်" : "Save"} initial={{ name: b.name, category: b.category, city: b.city, country: b.country, hours: b.hours, description: b.description, contact: b.contact || {}, social_url: b.social_url || "" }} onSave={async (v) => { await dir.updateBusiness(b.id, v); setEdit(false); load(); }} /></div>}
      </div>
      <p style={{ fontSize: 11, color: "#999", marginTop: 14, lineHeight: 1.6 }}>{mm ? "MyanNet သည် လုပ်ငန်း၏ အရည်အသွေးကို အာမမခံပါ။ ငွေကြေးကိစ္စများကို ကိုယ်တိုင် သတိထားပါ။" : "MyanNet does not vouch for any business and never handles payments. Ratings come from community members; one rating per person."}</p>
    </div>
  );
}

export default function Page() { return <Shell section="directory">{(lang, user) => <Detail lang={lang} user={user} />}</Shell>; }
