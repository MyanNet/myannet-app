"use client";
import { useEffect, useState } from "react";
import * as store from "@/lib/store";
import { AppCtx } from "@/lib/ctx";
import type { Lang } from "@/lib/i18n";
import Login from "./Login";
import { THEME } from "./ui";
import Track from "./Track";

// Light frame for stand-alone pages (Business Directory): sign-in, language, and a way home.
export default function Shell({ children, section }: { children: (lang: Lang, user: store.AppUser | null) => React.ReactNode; section: string }) {
  const [user, setUser] = useState<store.AppUser | null>(null);
  const [lang, setLang] = useState<Lang>("en");
  const [login, setLogin] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    try { const l = localStorage.getItem("mn_lang"); if (l === "mm" || l === "en") setLang(l); } catch {}
    store.getUser().then(setUser);
    return store.onAuthChange((u) => { setUser(u); if (u) setLogin(false); });
  }, []);
  const pick = (l: Lang) => { setLang(l); try { localStorage.setItem("mn_lang", l); } catch {} };
  const ctx = { user, lang, openLogin: () => setLogin(true), openPost: () => { window.location.href = "/"; }, refresh: () => setVersion((v) => v + 1), version };
  return (
    <AppCtx.Provider value={ctx}>
      <Track section={section} />
      <div style={{ fontFamily: "'Segoe UI',system-ui,sans-serif", background: THEME.page, minHeight: "100vh" }}>
        <div style={{ background: "#fff", boxShadow: "0 2px 10px rgba(0,0,0,0.06)", position: "sticky", top: 0, zIndex: 50 }}>
          <div style={{ maxWidth: 1000, margin: "0 auto", padding: "10px 16px", display: "flex", alignItems: "center", gap: 10 }}>
            <a href="/" style={{ fontWeight: 900, color: THEME.greenDark, textDecoration: "none", fontSize: 18 }}>🇲🇲 MyanNet</a>
            <a href="/directory" style={{ fontWeight: 800, color: "#9d174d", textDecoration: "none", fontSize: 14 }}>🏪 {lang === "mm" ? "လုပ်ငန်းလမ်းညွှန်" : "Business Directory"}</a>
            <span style={{ flex: 1 }} />
            {(["en", "mm"] as Lang[]).map((l) => (
              <button key={l} onClick={() => pick(l)} style={{ border: "none", borderRadius: 14, padding: "4px 10px", fontWeight: 800, cursor: "pointer", background: lang === l ? THEME.green : "#eef5ee", color: lang === l ? "#fff" : THEME.greenDark }}>{l === "en" ? "EN" : "မြန်မာ"}</button>
            ))}
            {user ? <button onClick={() => store.signOut()} style={{ border: "none", background: "none", color: "#888", cursor: "pointer", fontSize: 12 }}>{lang === "mm" ? "ထွက်ရန်" : "Log out"}</button>
              : <button onClick={() => setLogin(true)} style={{ border: "none", borderRadius: 14, padding: "6px 12px", background: THEME.red, color: "#fff", fontWeight: 800, cursor: "pointer" }}>{lang === "mm" ? "ဝင်ရန်" : "Log in"}</button>}
          </div>
        </div>
        <div style={{ maxWidth: 1000, margin: "0 auto", padding: "18px 16px 40px" }}>{children(lang, user)}</div>
      </div>
      {login && <Login onClose={() => setLogin(false)} />}
    </AppCtx.Provider>
  );
}
