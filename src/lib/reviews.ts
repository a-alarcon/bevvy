import { countOf } from '@/components/sip-card';
import { escapeLike } from '@/components/spot-picker';
import { supabase } from '@/lib/supabase';

/** Drink 2+ of a sip post (sips.extra_drinks). Everything past name and type is set only when per_drink. */
export type ExtraDrink = {
  drink_name: string;
  drink_type: string;
  taste?: number | null;
  value?: number | null;
  notes?: string | null;
  price?: number | null;
  served?: string | null;
  milk?: string | null;
  sweetness?: number | null;
  flavors?: string[] | null;
};

/** One drink of a post with its effective review: its own in per-drink mode, else the post's. */
export type PostDrink = {
  drink_name: string;
  drink_type: string;
  taste: number;
  value: number;
  notes: string | null;
  price: number | null;
  served: string | null;
  milk: string | null;
  sweetness: number | null;
  flavors: string[] | null;
};

type DrinkSource = {
  drink_name: string;
  drink_type: string;
  taste: number;
  value?: number;
  notes: string | null;
  price?: number | null;
  served?: string | null;
  milk?: string | null;
  sweetness?: number | null;
  flavors?: string[] | null;
  per_drink?: boolean;
  extra_drinks?: ExtraDrink[] | null;
};

/** Every drink in a sip post, first one first. The one place the all-in-one vs per-drink rule lives. */
export function drinksOf(s: DrinkSource): PostDrink[] {
  const first = {
    drink_name: s.drink_name,
    drink_type: s.drink_type,
    taste: Number(s.taste),
    value: Number(s.value ?? s.taste),
    notes: s.notes,
    price: s.price ?? null,
    served: s.served ?? null,
    milk: s.milk ?? null,
    sweetness: s.sweetness ?? null,
    flavors: s.flavors ?? null,
  };
  return [
    first,
    ...(s.extra_drinks ?? []).map((d) => ({
      drink_name: d.drink_name,
      drink_type: d.drink_type,
      taste: s.per_drink && d.taste != null ? Number(d.taste) : first.taste,
      value: s.per_drink && d.value != null ? Number(d.value) : first.value,
      notes: s.per_drink ? (d.notes ?? null) : first.notes,
      price: d.price ?? null,
      // How it was ordered belongs to each drink; with one shared review, the flavors are shared too.
      served: d.served ?? null,
      milk: d.milk ?? null,
      sweetness: d.sweetness ?? null,
      flavors: s.per_drink ? (d.flavors ?? null) : first.flavors,
    })),
  ];
}

/** "Matcha Latte", "Matcha Latte & Ube Latte", or "Matcha Latte, Ube Latte + 2 more". */
export function drinksText(s: DrinkSource) {
  const names = drinksOf(s).map((d) => d.drink_name);
  if (names.length <= 2) return names.join(' & ');
  return `${names.slice(0, 2).join(', ')} + ${names.length - 2} more`;
}

/** The post's star rating: the drink's, or the average across drinks when each was rated on its own. */
export function postTaste(s: DrinkSource) {
  const drinks = drinksOf(s);
  return drinks.reduce((sum, d) => sum + d.taste, 0) / drinks.length;
}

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
  per_drink: boolean;
  extra_drinks: ExtraDrink[];
  created_at: string;
  profiles: { username: string | null; display_name: string | null } | null;
  likes: { count: number }[];
  comments: { count: number }[];
  sip_photos: { path: string }[];
};

const COLUMNS =
  'id, user_id, drink_name, drink_type, taste, value, ambiance, notes, flavors, price, visibility, per_drink, extra_drinks, created_at, ' +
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
export type DrinkSip = Review & {
  served: string | null;
  milk: string | null;
  sweetness: number | null;
  place_id: string;
  places: { id: string; name: string | null; area: string | null; lat: number | null; lng: number | null } | null;
};

/** Every sip you can see with a drink whose name contains this one, e.g. "Ube Latte" also finds "Iced Ube Latte". */
// shortcut: loads up to 1000 sips and ranks cafes here; move to a database view when drinks get popular.
export async function loadDrinkSips(name: string) {
  const like = `%${escapeLike(name.trim())}%`;
  const { data, error } = await supabase
    .from('sips')
    .select(COLUMNS + ', place_id, served, milk, sweetness, places(id, name, area, lat, lng)')
    .ilike('all_drink_names', like)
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
  for (const d of reviews.flatMap(drinksOf)) {
    const key = d.drink_name.trim().toLowerCase();
    const item = items.get(key) ?? { name: d.drink_name.trim(), sips: 0, tastes: [], prices: [] };
    item.sips += 1;
    item.tastes.push(d.taste);
    if (d.price != null) item.prices.push(Number(d.price));
    items.set(key, item);
  }
  return [...items.values()]
    .sort((a, b) => b.sips - a.sips)
    .map((i) => ({ name: i.name, sips: i.sips, rating: avg(i.tastes) ?? 0, price: avg(i.prices) }));
}

export type MenuItem = { name: string; section: string | null; price: number | null; checked_on: string };

/**
 * The cafe's own menu (listed prices) in its order with Bevvy ratings attached by exact name, then drinks people
 * logged that the menu doesn't list. `paid` is what people paid on average; `listed` is the menu price.
 */
export function mergeMenu(official: MenuItem[], logged: ReturnType<typeof menuFrom>) {
  const key = (s: string) => s.trim().toLowerCase();
  const byName = new Map(logged.map((m) => [key(m.name), m]));
  const listed = new Set(official.map((o) => key(o.name)));
  return [
    ...official.map((o) => {
      const l = byName.get(key(o.name));
      return {
        name: o.name,
        section: o.section,
        listed: o.price == null ? null : Number(o.price),
        paid: null,
        sips: l?.sips ?? 0,
        rating: l?.rating ?? null,
      };
    }),
    ...logged
      .filter((m) => !listed.has(key(m.name)))
      .map((m) => ({ name: m.name, section: null, listed: null, paid: m.price, sips: m.sips, rating: m.rating })),
  ];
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
