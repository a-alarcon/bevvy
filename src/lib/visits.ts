import { supabase } from '@/lib/supabase';

export type Visit = {
  id: string;
  drink_name: string;
  drink_type: string;
  taste: number;
  sipped_on: string;
  place_id: string;
  places: { id: string; name: string | null; area: string | null; lat: number | null; lng: number | null } | null;
  sip_photos: { path: string }[];
  event: { id: string; name: string; kind: 'popup' | 'event' | 'market' } | null;
};

/** One passport stamp per cafe, dated the first time you logged a sip there. */
export type Stamp = {
  place: NonNullable<Visit['places']>;
  first: string;
  count: number;
  avg: number;
  latest: Visit;
};

// shortcut: loads up to 1000 sips and works out stamps here; move to a database view if people log more.
export async function loadVisits(userId: string) {
  const { data, error } = await supabase
    .from('sips')
    .select('id, drink_name, drink_type, taste, sipped_on, place_id, places(id, name, area, lat, lng), sip_photos(path), event:events(id, name, kind)')
    .eq('user_id', userId)
    .order('sipped_on', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1000);
  return { visits: (data as unknown as Visit[] | null) ?? [], error: error?.message ?? null };
}

/** Stamps in the order they were earned (oldest first). Visits must be newest first, as loadVisits returns them. */
export function stampsFrom(visits: Visit[]): Stamp[] {
  const byPlace = new Map<string, Stamp>();
  for (const v of visits) {
    if (!v.places) continue;
    const s = byPlace.get(v.place_id);
    if (!s) {
      byPlace.set(v.place_id, { place: v.places, first: v.sipped_on, count: 1, avg: Number(v.taste), latest: v });
    } else {
      s.avg = (s.avg * s.count + Number(v.taste)) / (s.count + 1);
      s.count += 1;
      if (v.sipped_on < s.first) s.first = v.sipped_on;
    }
  }
  return [...byPlace.values()].sort((a, b) => a.first.localeCompare(b.first));
}

export type Sticker = { event: NonNullable<Visit['event']>; first: string };

/** One sticker per event, dated by your first sip there, oldest first. Visits must be newest first. */
export function stickersFrom(visits: Visit[]): Sticker[] {
  const byEvent = new Map<string, Sticker>();
  for (const v of visits) if (v.event) byEvent.set(v.event.id, { event: v.event, first: v.sipped_on }); // the last (oldest) wins
  return [...byEvent.values()].sort((a, b) => a.first.localeCompare(b.first));
}

const MILESTONES = [5, 10, 20, 50, 100, 200, 500];
export const nextMilestone = (stamps: number) => MILESTONES.find((m) => m > stamps) ?? stamps + 100;

/** "Makati" from "Legazpi Village, Makati": the city is the last part of an area. */
export const cityOf = (area: string | null) => area?.split(',').pop()?.trim() || null;

/** '2026-10-03' -> '03 OCT 26', the passport-stamp date style. */
export function stampDate(day: string) {
  const [y, m, d] = day.split('-');
  const month = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][Number(m) - 1];
  return `${d} ${month} ${y.slice(2)}`;
}
