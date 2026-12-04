import { DRINK_TYPES } from '@/components/sip-form';
import { postedBy } from '@/lib/people';
import { supabase } from '@/lib/supabase';

/** The sip columns a taste profile is built from. */
export type TasteSip = { drink_type: string; taste: number; flavors: string[] | null; places: { area: string | null } | null };
export const TASTE_COLUMNS = 'drink_type, taste, flavors, places(area)';

/** The taste profile unlocks after this many sips (design p.63). */
export const TASTE_UNLOCK = 5;

export type Taste = {
  total: number;
  types: { type: string; label: string; pct: number; avg: number }[];
  flavors: { name: string; count: number }[];
  places: { name: string; pct: number }[];
};

const pct = (n: number, total: number) => Math.round((n / total) * 100);

/** Drink split, top flavors and favorite neighborhoods, from a list of sips. */
export function tasteFrom(sips: TasteSip[]): Taste {
  const total = sips.length;
  const types = new Map<string, { n: number; sum: number }>();
  const flavors = new Map<string, number>();
  const areas = new Map<string, number>();
  for (const s of sips) {
    const t = types.get(s.drink_type) ?? { n: 0, sum: 0 };
    t.n += 1;
    t.sum += Number(s.taste);
    types.set(s.drink_type, t);
    for (const f of s.flavors ?? []) flavors.set(f, (flavors.get(f) ?? 0) + 1);
    const area = s.places?.area?.split(',')[0].trim() || 'Other';
    areas.set(area, (areas.get(area) ?? 0) + 1);
  }

  // Top 3 neighborhoods, the rest folded into Other.
  const byCount = [...areas].filter(([name]) => name !== 'Other').sort((a, b) => b[1] - a[1]);
  const top = byCount.slice(0, 3);
  const other = total - top.reduce((sum, [, n]) => sum + n, 0);

  return {
    total,
    types: [...types]
      .sort((a, b) => b[1].n - a[1].n)
      .map(([type, { n, sum }]) => ({
        type,
        label: DRINK_TYPES.find((d) => d.value === type)?.label ?? type,
        pct: pct(n, total),
        avg: sum / n,
      })),
    flavors: [...flavors].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count })),
    places: [...top.map(([name, n]) => ({ name, pct: pct(n, total) })), ...(other > 0 ? [{ name: 'Other', pct: pct(other, total) }] : [])],
  };
}

/** Drink types in both people's top 3, e.g. ["Ube", "Matcha"], for "You both like Ube and Matcha". */
export function sharedLoves(a: Taste, b: Taste) {
  const top = (t: Taste) => t.types.slice(0, 3);
  const theirs = new Set(top(b).map((t) => t.type));
  return top(a)
    .filter((t) => theirs.has(t.type))
    .map((t) => t.label);
}

// shortcut: loads up to 1000 sips and adds them up here; move to a database view if people log more.
export async function loadTaste(userId: string) {
  const { data, error } = await supabase.from('sips').select(TASTE_COLUMNS).or(postedBy(userId)).limit(1000); // cross-posts count too
  return { taste: tasteFrom((data as unknown as TasteSip[] | null) ?? []), error: error?.message ?? null };
}
