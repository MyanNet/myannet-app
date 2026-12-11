import { ImageResponse } from "next/og";
import { todayListings, ICON } from "../data";

export const dynamic = "force-dynamic";

// Small square picture for the daily Facebook post. Facebook shows images under 600px as a compact
// thumbnail beside the text, instead of a large banner.
export async function GET(req: Request) {
  const items = await todayListings();
  const counts: Record<string, number> = {};
  for (const i of items) counts[i.pillar] = (counts[i.pillar] || 0) + 1;
  const order = ["jobs", "rent", "services", "biz", "cargo", "events"].filter((p) => counts[p]);
  // Use the post's own date (?d=YYYY-MM-DD) so Facebook's later re-fetches don't show tomorrow's date.
  const d = new URL(req.url).searchParams.get("d") || "";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  const day = (m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12)) : new Date())
    .toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: m ? "UTC" : "America/New_York" }).toUpperCase();
  const n = items.length;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        background: "linear-gradient(160deg, #FBF6EE 0%, #F4C7AE 100%)", fontFamily: "sans-serif", color: "#2F4A3A" }}>
        <div style={{ display: "flex", fontSize: 26, fontWeight: 800, letterSpacing: 2, color: "#c0392b" }}>TODAY · {day}</div>
        <div style={{ display: "flex", fontSize: n > 0 ? 150 : 90, fontWeight: 900, lineHeight: 1, marginTop: 6, color: "#c0392b" }}>{n > 0 ? n : "NEW"}</div>
        <div style={{ display: "flex", fontSize: 34, fontWeight: 900, marginTop: -4 }}>{n > 0 ? "NEW POSTS" : "POSTS DAILY"}</div>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 10, marginTop: 18, fontSize: 30 }}>
          {(order.length ? order : ["jobs", "rent", "services", "biz", "cargo"]).map((p) => (
            <div key={p} style={{ display: "flex", alignItems: "center", background: "#ffffffcc", borderRadius: 14, padding: "4px 10px" }}>
              {ICON[p]}{counts[p] ? <span style={{ marginLeft: 4, fontWeight: 800, fontSize: 24 }}>{counts[p]}</span> : null}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", marginTop: 18, fontSize: 24, fontWeight: 800, background: "#2F4A3A", color: "#fff", borderRadius: 20, padding: "6px 16px" }}>myannet.app</div>
      </div>
    ),
    { width: 400, height: 400, emoji: "twemoji", headers: { "Cache-Control": "public, max-age=600" } },
  );
}
