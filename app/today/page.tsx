import type { Metadata } from "next";
import { todayListings, ICON, NAME, shortTitle } from "./data";
import Home from "./Home";

export const dynamic = "force-dynamic";

// The link used in the daily Facebook Page post. Its preview is a small square picture plus
// today's headline, so the post stays compact. Visitors are sent on to the home page.
export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string>> }): Promise<Metadata> {
  const items = await todayListings();
  const sp = await searchParams;
  const d = (sp.d || "").replace(/[^0-9-]/g, "").slice(0, 10);
  const counts: Record<string, number> = {};
  for (const i of items) counts[i.pillar] = (counts[i.pillar] || 0) + 1;
  const parts = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([p, c]) => `${ICON[p] || "🆕"} ${c} ${NAME[p] || p}`);
  const title = items.length ? `🆕 ${items.length} new today on MyanNet — ${parts.join(" · ")}` : "🆕 New every day on MyanNet — jobs, rooms, services & more";
  const description = items.slice(0, 4).map((i) => `${shortTitle(i.title)} (${i.city})`).join(" · ") || "Free for Myanmar people everywhere — jobs, rooms, services, cargo, buy & sell.";
  const img = `/today/card?d=${d || "x"}`;
  return {
    title, description,
    openGraph: { title, description, url: `https://www.myannet.app/today${d ? `?d=${d}` : ""}`, siteName: "MyanNet | မြန်နက်", images: [{ url: img, width: 400, height: 400, alt: "Today on MyanNet" }], type: "website" },
    twitter: { card: "summary", title, description, images: [img] },
  };
}

export default function Today() {
  return <Home />;
}
