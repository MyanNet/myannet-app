import { supabase } from "@/lib/supabase";

export type TodayItem = { pillar: string; kind: string; title: string; city: string; country: string };

// Listings added in the last 24 hours (what the morning refresh just put up).
export async function todayListings(): Promise<TodayItem[]> {
  if (!supabase) return [];
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { data } = await supabase.from("listings").select("pillar,kind,title,city,country")
    .eq("status", "active").gte("created_at", since).order("created_at", { ascending: false }).limit(30);
  return (data as TodayItem[]) || [];
}

export const ICON: Record<string, string> = { jobs: "💼", rent: "🏠", services: "🛠️", biz: "🏪", cargo: "📦", events: "🎉" };
export const NAME: Record<string, string> = { jobs: "Jobs", rent: "Rooms", services: "Services", biz: "Buy/Sell", cargo: "Cargo", events: "Events" };

// English part of a "English — detail / Burmese" title.
export const shortTitle = (t: string) => t.split(" / ")[0].split(" — ")[0].trim();
