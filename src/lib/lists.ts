import { supabase } from '@/lib/supabase';
import type { Theme } from '@/theme';

export type ListSpot = { place_id: string; position: number; places: {
    id: string;
    name: string | null;
    area: string | null;
    lat: number | null;
    lng: number | null;
    google_place_id: string | null;
    bevvy_score: number | null;
  } | null;
};
export type List = {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  visibility: 'public' | 'mutuals' | 'private';
  ranked: boolean;
  created_at: string;
  profiles: { username: string | null; display_name: string | null } | null;
  list_spots: ListSpot[];
};

export const LIST_COLUMNS =
  'id, user_id, name, description, visibility, ranked, created_at, profiles!lists_user_id_fkey(username, display_name), ' +
  'list_spots(place_id, position, places(id, name, area, lat, lng, google_place_id, bevvy_score))';

export const VISIBILITY_LABEL = { public: 'Public', mutuals: 'Mutuals', private: 'Private' } as const;

/** Spots in list order (ranked lists by position; others by position too, which is the order they were added). */
export const spotsOf = (l: Pick<List, 'list_spots'>) =>
  [...l.list_spots].sort((a, b) => a.position - b.position).flatMap((s) => (s.places ? [{ ...s.places, name: s.places.name ?? 'Google Maps spot' }] : []));

/** A stable color per cafe, so the same spot looks the same in every list mosaic. */
export function spotColor(theme: Theme, placeId: string) {
  const palette = [theme.drink.ube, theme.drink.matcha, theme.drink.hojicha, theme.pink, theme.drink.coffee, theme.drink.milkTea, theme.drink.fruitTea];
  let h = 0;
  for (const ch of placeId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return palette[h % palette.length];
}

export const spotsText = (n: number) => `${n} ${n === 1 ? 'spot' : 'spots'}`;

/** A user's lists that you're allowed to see (RLS filters private and mutuals-only ones), newest first. */
export async function loadLists(userId: string) {
  const { data, error } = await supabase.from('lists').select(LIST_COLUMNS).eq('user_id', userId).order('created_at', { ascending: false });
  return { lists: (data as unknown as List[] | null) ?? [], error: error?.message ?? null };
}
