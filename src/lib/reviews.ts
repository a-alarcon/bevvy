import { countOf } from '@/components/sip-card';
import { escapeLike } from '@/components/spot-picker';
import { supabase } from '@/lib/supabase';

/** A sip shown as a review on a cafe's pages. RLS already hides private and non-mutual sips. */
export type Review = {
  id: string;
  user_id: string;
  drink_name: string;
  drink_type: string;
  taste: number;
  value: number;
  ambiance: number | null;
  notes: string | null;
  flavors: string[] | null;
  price: number | null;
  visibility: string;
  created_at: string;
  profiles: { username: string | null; display_name: string | null } | null;
  likes: { count: number }[];
  comments: { count: number }[];
  sip_photos: { path: string }[];
};

const COLUMNS =
  'id, user_id, drink_name, drink_type, taste, value, ambiance, notes, flavors, price, visibility, created_at, ' +
  'profiles!sips_user_id_fkey(username, display_name), likes(count), comments(count), sip_photos(path)';

// shortcut: loads the newest 500 sips and works out tags, menu and averages here; move to database views when cafes get busy.
export async function loadReviews(placeId: string) {
  const { data, error } = await supabase
    .from('sips')
    .select(COLUMNS)
    .eq('place_id', placeId)
    .order('created_at', { ascending: false })
    .limit(500);
  return { reviews: (data as unknown as Review[] | null) ?? [], error: error?.message ?? null };
}

/** A review plus the cafe it was logged at, for drink pages. */
export type DrinkSip = Review & { place_id: string; places: { id: string; name: string | null; area: string | null } | null };

/** Every sip you can see whose drink name contains this one, e.g. "Ube Latte" also finds "Iced Ube Latte". */
// shortcut: loads up to 1000 sips and ranks cafes here; move to a database view when drinks get popular.
export async function loadDrinkSips(name: string) {
  const like = `%${escapeLike(name.trim())}%`;
  const { data, error } = await supabase
    .from('sips')
    .select(COLUMNS + ', place_id, places(id, name, area)')
    .ilike('drink_name', like)
    .order('created_at', { ascending: false })
    .limit(1000);
  return { sips: (data as unknown as DrinkSip[] | null) ?? [], error: error?.message ?? null };
}

/** Which sips at this cafe you liked, and who you follow (for the Friends filter). */
export async function loadMine(userId: string | null, placeId: string) {
  if (!userId) return { liked: new Set<string>(), following: new Set<string>() };
  const [l, f] = await Promise.all([
    supabase.from('likes').select('sip_id, sip:sips!inner(place_id)').eq('user_id', userId).eq('sip.place_id', placeId),
    supabase.from('follows').select('followee_id').eq('follower_id', userId),
  ]);
  return {
    liked: new Set((l.data ?? []).map((r) => r.sip_id as string)),
    following: new Set((f.data ?? []).map((r) => r.followee_id as string)),
  };
}

export const likesOf = (r: Review) => countOf(r.likes);
export const authorOf = (r: Review) => r.profiles?.display_name || r.profiles?.username || 'Someone';
const avg = (nums: number[]) => (nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null);

/** "Relevant": most liked, then reviews with words, then newest. */
export const byRelevance = (a: Review, b: Review) =>
  likesOf(b) - likesOf(a) || Number(!!b.notes) - Number(!!a.notes) || b.created_at.localeCompare(a.created_at);

/** Flavor tags people picked here, most common first. */
export function tagsFrom(reviews: Review[]) {
  const counts = new Map<string, number>();
  for (const r of reviews) for (const f of r.flavors ?? []) counts.set(f, (counts.get(f) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }));
}

/** The menu, built from the drink names people logged here (case and spacing ignored), most logged first. */
export function menuFrom(reviews: Review[]) {
  const items = new Map<string, { name: string; sips: number; tastes: number[]; prices: number[] }>();
  for (const r of reviews) {
    const key = r.drink_name.trim().toLowerCase();
    const item = items.get(key) ?? { name: r.drink_name.trim(), sips: 0, tastes: [], prices: [] };
    item.sips += 1;
    item.tastes.push(Number(r.taste));
    if (r.price != null) item.prices.push(Number(r.price));
    items.set(key, item);
  }
  return [...items.values()]
    .sort((a, b) => b.sips - a.sips)
    .map((i) => ({ name: i.name, sips: i.sips, rating: avg(i.tastes) ?? 0, price: avg(i.prices) }));
}

/** Average taste, value and ambiance, and how many reviews gave each star (5 down to 1). */
export function summaryOf(reviews: Review[]) {
  const stars = [5, 4, 3, 2, 1].map((n) => reviews.filter((r) => Math.round(Number(r.taste)) === n).length);
  return {
    taste: avg(reviews.map((r) => Number(r.taste))),
    value: avg(reviews.map((r) => Number(r.value))),
    ambiance: avg(reviews.flatMap((r) => (r.ambiance == null ? [] : [Number(r.ambiance)]))),
    stars,
  };
}
