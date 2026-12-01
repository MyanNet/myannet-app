import type { Business, Rating } from "@/lib/directory";
import { isTrusted } from "@/lib/directory";

export function Badges({ b, r, lang }: { b: Business; r?: Rating; lang: string }) {
  const mm = lang === "mm";
  const pill = (bg: string, color: string, text: string, title: string) => <span title={title} style={{ background: bg, color, borderRadius: 20, padding: "3px 9px", fontSize: 11, fontWeight: 800 }}>{text}</span>;
  return <>
    {b.verified_owner && pill("#dcfce7", "#166534", mm ? "✅ ပိုင်ရှင်အတည်ပြုပြီး" : "✅ Verified owner", "MyanNet confirmed this page is run by the business owner. It does not vouch for quality.")}
    {isTrusted(r) && pill("#fef3c7", "#92400e", mm ? "⭐ အသိုင်းအဝိုင်းယုံကြည်" : "⭐ Community trusted", "5 or more ratings from different people, averaging 4 stars or higher.")}
  </>;
}
