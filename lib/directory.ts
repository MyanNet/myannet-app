import { supabase } from "./supabase";
import type { AppUser, Contact } from "./store";

export type Business = {
  id: string; name: string; category: string; city: string; country: string; hours: string; description: string;
  contact: Contact; social_url: string | null; owner_id: string | null; verified_owner: boolean; verified_at: string | null;
  source_url: string | null; status: string; created_at: string;
};
export type Rating = { avg: number; count: number };
export type PendingClaim = { claim_id: string; business_id: string; business_name: string; social_url: string | null; contact: Contact; claimant_name: string; note: string; code: string; created_at: string };

export const CATS: [string, string, string, string][] = [
  ["restaurant", "🍜", "Restaurants & food", "စားသောက်ဆိုင်"],
  ["grocery", "🛒", "Grocery & market", "ကုန်စုံဆိုင်"],
  ["shop", "🛍️", "Shops & online stores", "ဆိုင်များ"],
  ["beauty", "💇", "Beauty & salon", "အလှပြင်"],
  ["services", "🛠️", "Services & offices", "ဝန်ဆောင်မှု"],
  ["cargo", "📦", "Cargo & delivery", "ကုန်ပို့"],
  ["other", "🏪", "Other", "အခြား"],
];
export const catOf = (k: string) => CATS.find((c) => c[0] === k) || CATS[CATS.length - 1];
export const reviewKey = (id: string) => "b-" + id;
// "Community trusted": at least 5 star ratings from different people, averaging 4 or more.
export const isTrusted = (r?: Rating) => !!r && r.count >= 5 && r.avg >= 4;

const db = () => { if (!supabase) throw new Error("Not connected"); return supabase; };

export async function fetchBusinesses(): Promise<Business[]> {
  const { data, error } = await db().from("businesses").select("*").eq("status", "active").order("created_at", { ascending: false }).limit(500);
  if (error) throw error; return (data as Business[]) || [];
}
export async function getBusiness(id: string): Promise<Business | null> {
  const { data } = await db().from("businesses").select("*").eq("id", id).maybeSingle();
  return (data as Business) || null;
}
export async function fetchRatings(): Promise<Record<string, Rating>> {
  const { data } = await db().from("reviews").select("listing_id,stars").like("listing_id", "b-%").not("stars", "is", null).limit(5000);
  const acc: Record<string, { s: number; n: number }> = {};
  for (const r of (data as { listing_id: string; stars: number }[]) || []) {
    const id = r.listing_id.slice(2); acc[id] = acc[id] || { s: 0, n: 0 }; acc[id].s += r.stars; acc[id].n += 1;
  }
  const out: Record<string, Rating> = {};
  for (const [k, v] of Object.entries(acc)) out[k] = { avg: v.s / v.n, count: v.n };
  return out;
}
export type BusinessInput = { name: string; category: string; city: string; country: string; hours: string; description: string; contact: Contact; social_url: string };
const clean = (i: BusinessInput) => ({
  name: i.name.trim().slice(0, 120), category: i.category, city: i.city.trim().slice(0, 80), country: i.country.trim().slice(0, 60),
  hours: i.hours.trim().slice(0, 160), description: i.description.trim().slice(0, 2000), contact: i.contact,
  social_url: /^https:\/\//.test(i.social_url.trim()) ? i.social_url.trim() : null,
});
export async function registerBusiness(user: AppUser, input: BusinessInput): Promise<string> {
  const { data, error } = await db().from("businesses").insert({ ...clean(input), owner_id: user.id }).select("id").single();
  if (error) throw error;
  const id = (data as { id: string }).id;
  await db().from("business_claims").insert({ business_id: id, user_id: user.id, claimant_name: user.name, note: "Registered by owner" });
  return id;
}
export async function updateBusiness(id: string, input: BusinessInput) {
  const { error } = await db().from("businesses").update(clean(input)).eq("id", id);
  if (error) throw error;
}
export async function claimBusiness(user: AppUser, id: string, note: string) {
  const { error } = await db().from("business_claims").insert({ business_id: id, user_id: user.id, claimant_name: user.name, note: note.slice(0, 500) });
  if (error && !/duplicate|unique/i.test(error.message)) throw error;
}
export async function myClaim(id: string, user: AppUser): Promise<{ status: string; attempts: number } | null> {
  const { data } = await db().from("business_claims").select("status,attempts").eq("business_id", id).eq("user_id", user.id).order("created_at", { ascending: false }).limit(1);
  return ((data as { status: string; attempts: number }[]) || [])[0] || null;
}
export async function verifyCode(id: string, code: string): Promise<boolean> {
  const { data, error } = await db().rpc("verify_business_claim", { p_business: id, p_code: code });
  if (error) throw error; return !!data;
}
export async function adminPendingClaims(): Promise<PendingClaim[]> {
  const { data, error } = await db().rpc("admin_pending_claims");
  if (error) throw error; return (data as PendingClaim[]) || [];
}
export async function adminRejectClaim(claimId: string) {
  const { error } = await db().from("business_claims").update({ status: "rejected" }).eq("id", claimId);
  if (error) throw error;
}
export async function adminVerifiedList(): Promise<Business[]> {
  const { data } = await db().from("businesses").select("*").eq("verified_owner", true).order("verified_at", { ascending: true });
  return (data as Business[]) || [];
}
export async function adminRemoveBadge(id: string) {
  const { error } = await db().from("businesses").update({ verified_owner: false, verified_at: null }).eq("id", id);
  if (error) throw error;
}
export async function adminSetStatus(id: string, status: "active" | "hidden") {
  const { error } = await db().from("businesses").update({ status }).eq("id", id);
  if (error) throw error;
}
