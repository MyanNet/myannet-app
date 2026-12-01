"use client";
import { useState } from "react";
import Shell from "@/components/Shell";
import BizForm, { EMPTY } from "@/components/BizForm";
import { Btn, THEME } from "@/components/ui";
import { registerBusiness } from "@/lib/directory";
import { useApp } from "@/lib/ctx";
import type { Lang } from "@/lib/i18n";
import type { AppUser } from "@/lib/store";

function Register({ lang, user }: { lang: Lang; user: AppUser | null }) {
  const { openLogin } = useApp();
  const [agree, setAgree] = useState(false);
  const mm = lang === "mm";
  const rules = mm ? [
    "စာရင်းသွင်းခြင်း အခမဲ့ဖြစ်သည်။",
    "ကိုယ့်လုပ်ငန်းကို ကိုယ်တိုင် အဆင့်မသတ်မှတ်ရ၊ မိသားစု/ဝန်ထမ်းများကိုလည်း မခိုင်းရ။",
    "သုံးသပ်ချက်ပေးလျှင် လက်ဆောင်၊ လျှော့ဈေး မပေးရ။",
    "မကောင်းသော သုံးသပ်ချက်ကို ဖျက်ခိုင်း၍မရ — ယဉ်ကျေးစွာ ပြန်ဖြေနိုင်သည်။",
    "စည်းမျဉ်းချိုးဖောက်လျှင် အမှတ်တံဆိပ် ဖယ်ရှားခံရမည်။",
  ] : [
    "Listing is free.",
    "Don't rate your own business, and don't ask family or staff to.",
    "Don't offer gifts or discounts in exchange for reviews.",
    "You can't remove honest bad reviews — you can reply politely.",
    "Breaking these rules means losing your badge or your page.",
  ];
  if (!user) return <div style={{ background: "#fff", borderRadius: 16, padding: 20, maxWidth: 520 }}>
    <h1 style={{ fontSize: 20, color: "#9d174d", marginTop: 0 }}>{mm ? "သင့်လုပ်ငန်းကို စာရင်းသွင်းပါ" : "Add your business"}</h1>
    <p style={{ color: "#555" }}>{mm ? "စာရင်းသွင်းရန် အရင်ဝင်ပါ။" : "Please log in first so you can manage your page later."}</p>
    <Btn onClick={openLogin}>{mm ? "ဝင်ရန်" : "Log in"}</Btn>
  </div>;
  return (
    <div style={{ background: "#fff", borderRadius: 16, padding: 20, maxWidth: 620 }}>
      <h1 style={{ fontSize: 20, color: "#9d174d", marginTop: 0 }}>{mm ? "သင့်လုပ်ငန်းကို စာရင်းသွင်းပါ" : "Add your business"}</h1>
      <div style={{ background: "#fff7ed", borderRadius: 12, padding: 12, fontSize: 13, lineHeight: 1.7 }}>
        <b>{mm ? "တရားမျှတသော သုံးသပ်ချက် စည်းမျဉ်းများ" : "Fair review rules"}</b>
        <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{rules.map((r) => <li key={r}>{r}</li>)}</ul>
        <label style={{ display: "flex", gap: 8, marginTop: 8, fontWeight: 700, cursor: "pointer" }}><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />{mm ? "သဘောတူပါသည်" : "I agree"}</label>
      </div>
      {agree && <BizForm lang={lang} initial={EMPTY} saveLabel={mm ? "စာရင်းသွင်းမည်" : "Create my page"} onSave={async (b) => {
        const id = await registerBusiness(user, b);
        window.location.href = `/directory/${id}?new=1`;
      }} />}
      <p style={{ fontSize: 12, color: THEME.greenText, marginTop: 12, lineHeight: 1.6 }}>{mm ? "စာမျက်နှာ ချက်ချင်းပေါ်ပါမည်။ ✅ ပိုင်ရှင်အတည်ပြုရန် MyanNet မှ သင့် Facebook စာမျက်နှာ သို့မဟုတ် ဖုန်းသို့ ကုဒ် ၆ လုံး ပို့ပေးပါမည်။" : "Your page appears right away. To earn ✅ Verified owner, MyanNet sends a 6-digit code to the business's own Facebook page or phone — type it on your page."}</p>
    </div>
  );
}

export default function Page() { return <Shell section="directory">{(lang, user) => <Register lang={lang} user={user} />}</Shell>; }
