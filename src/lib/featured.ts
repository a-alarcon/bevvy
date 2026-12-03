import { supabase } from '@/lib/supabase';

export type FeaturedDrink = { name: string; type: string; avg: number; sips: number; cafe: string | null };

/** Drinks people are logging, grouped by name, for Home > Featured (design p.13). */
// shortcut: built from the newest 500 sips you can see; move to a database view when Bevvy has more.
export async function loadFeaturedDrinks() {
  const { data, error } = await supabase
    .from('sips')
    .select('drink_name, drink_type, taste, places(name)')
    .neq('visibility', 'private')
    .order('created_at', { ascending: false })
    .limit(500);
  const groups = new Map<string, { name: string; type: string; total: number; sips: number; cafes: Map<string, number> }>();
  for (const s of (data ?? []) as unknown as {
    drink_name: string;
    drink_type: string;
    taste: number;
    places: { name: string | null } | null;
  }[]) {
    const key = s.drink_name.trim().toLowerCase();
    const g = groups.get(key) ?? { name: s.drink_name.trim(), type: s.drink_type, total: 0, sips: 0, cafes: new Map() };
    g.total += Number(s.taste);
    g.sips += 1;
    if (s.places?.name) g.cafes.set(s.places.name, (g.cafes.get(s.places.name) ?? 0) + 1);
    groups.set(key, g);
  }
  const drinks: FeaturedDrink[] = [...groups.values()].map((g) => ({
    name: g.name,
    type: g.type,
    avg: g.total / g.sips,
    sips: g.sips,
    cafe: [...g.cafes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
  }));
  return { drinks, error: error?.message ?? null };
}
