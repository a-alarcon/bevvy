import 'expo-sqlite/localStorage/install';

import { supabase } from '@/lib/supabase';

/** What people log at a cafe: its most-logged drink type, rating and drinks. */
export type CafeStats = {
  sips: number;
  avg: number;
  topType: string | null;
  types: Set<string>;
  drinks: Map<string, number>;
  photo: string | null; // newest sip photo here, for row thumbnails
};
/** One drink name across Bevvy, e.g. "Ube Latte": 34 cafes, 1,284 sips. */
export type DrinkStat = { name: string; cafes: number; sips: number; avg: number };

// shortcut: loads up to 3000 visible sips and adds them up here; move to a database view when Bevvy has more.
export async function loadCafeStats() {
  const { data, error } = await supabase
    .from('sips')
    .select('place_id, drink_type, drink_name, taste, sip_photos(path)')
    .order('created_at', { ascending: false })
    .limit(3000);
  const byPlace = new Map<string, CafeStats & { typeCounts: Map<string, number> }>();
  for (const s of data ?? []) {
    const c = byPlace.get(s.place_id) ?? {
      sips: 0,
      avg: 0,
      topType: null,
      types: new Set(),
      drinks: new Map(),
      photo: null,
      typeCounts: new Map(),
    };
    c.photo ??= s.sip_photos?.[0]?.path ?? null; // newest sips come first
    c.avg = (c.avg * c.sips + Number(s.taste)) / (c.sips + 1);
    c.sips += 1;
    c.types.add(s.drink_type);
    c.typeCounts.set(s.drink_type, (c.typeCounts.get(s.drink_type) ?? 0) + 1);
    const name = s.drink_name.trim();
    c.drinks.set(name, (c.drinks.get(name) ?? 0) + 1);
    byPlace.set(s.place_id, c);
  }
  for (const c of byPlace.values()) c.topType = [...c.typeCounts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return { stats: byPlace as Map<string, CafeStats>, error: error?.message ?? null };
}

/** Bevvy's own average counts fully from this many sips; below it, the spot's starting score fills the rest. */
export const BEVVY_TRUSTED_AT = 10;

/**
 * The star rating spots show: Bevvy's average weighted by how many sips back it (n of BEVVY_TRUSTED_AT), topped up
 * with the curated starting score (places.bevvy_score), or Google's rating for spots without one (testing only).
 * 0 sips = all starting score; 10+ sips = all Bevvy. google = Google was used; pick = the starting score still
 * outweighs the sips, so it's labelled "Bevvy pick".
 */
export function blendedRating(st: { sips: number; avg: number } | undefined, g: { rating: number } | undefined, score?: number | null) {
  const w = st ? Math.min(st.sips, BEVVY_TRUSTED_AT) / BEVVY_TRUSTED_AT : 0;
  const fill = score != null ? Number(score) : g?.rating; // Postgres numeric can arrive as text
  if (fill == null || w === 1) return st ? { avg: st.avg, google: false, pick: false } : null;
  return { avg: w * (st?.avg ?? 0) + (1 - w) * fill, google: score == null, pick: score != null && w < 0.5 };
}

/** Drink names containing the query, grouped case-insensitively, most logged first. */
export async function searchDrinks(like: string) {
  // shortcut: groups up to 1000 matching sips here; a database view would scale better.
  const { data } = await supabase.from('sips').select('drink_name, place_id, taste').ilike('drink_name', like).limit(1000);
  const groups = new Map<string, { name: string; cafes: Set<string>; sips: number; sum: number }>();
  for (const s of data ?? []) {
    const key = s.drink_name.trim().toLowerCase();
    const g = groups.get(key) ?? { name: s.drink_name.trim(), cafes: new Set(), sips: 0, sum: 0 };
    g.cafes.add(s.place_id);
    g.sips += 1;
    g.sum += Number(s.taste);
    groups.set(key, g);
  }
  return {
    drinks: [...groups.values()]
      .sort((a, b) => b.sips - a.sips)
      .map((g): DrinkStat => ({ name: g.name, cafes: g.cafes.size, sips: g.sips, avg: g.sum / g.sips })),
    // Cafes where a matching drink was logged, so "ube" finds cafes known for ube drinks.
    cafeIds: [...new Set((data ?? []).map((s) => s.place_id as string))],
  };
}

/** Straight-line distance in km (haversine). */
export function distanceKm(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLng = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
export { distanceText as kmText } from '@/lib/preferences'; // km or miles, from Preferences

/** "Near you" means within this many km: a short ride. */
export const NEAR_KM = 3;
type Point = { latitude: number; longitude: number };

/** IDs of Bevvy spots within km of you: a box query on lat/lng, trimmed to the circle. */
export async function placesNear(me: Point, km = NEAR_KM) {
  const dLat = km / 111;
  const dLng = km / (111 * Math.cos((me.latitude * Math.PI) / 180));
  const { data, error } = await supabase
    .from('places')
    .select('id, lat, lng')
    .gte('lat', me.latitude - dLat)
    .lte('lat', me.latitude + dLat)
    .gte('lng', me.longitude - dLng)
    .lte('lng', me.longitude + dLng)
    .limit(300); // shortcut: the ids go in a URL afterwards; use a database function when one area has more spots
  if (error) throw error;
  return (data ?? []).filter((p) => distanceKm(me, { latitude: p.lat, longitude: p.lng }) <= km).map((p) => p.id as string);
}

// Recent searches live on this phone only.
const RECENT_KEY = 'bevvy.recentSearches';
export function recentSearches(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
  } catch {
    return [];
  }
}
export function addRecentSearch(q: string) {
  const next = [q, ...recentSearches().filter((r) => r.toLowerCase() !== q.toLowerCase())].slice(0, 5);
  localStorage.setItem(RECENT_KEY, JSON.stringify(next));
}
export function clearRecentSearches() {
  localStorage.removeItem(RECENT_KEY);
}
