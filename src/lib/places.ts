import { supabase } from '@/lib/supabase';

// SpotPicker searches OpenStreetMap (searchOsm). Google results show too only while testing with
// EXPO_PUBLIC_GOOGLE_SEARCH=on (free Maps Demo Key, no production use). Profile shows names for Google spots.

// shortcut: Google results are for testing with the free Maps Demo Key, which forbids production use;
// set EXPO_PUBLIC_GOOGLE_SEARCH to anything but "on" (or remove it) before launch.
export const GOOGLE_SEARCH = process.env.EXPO_PUBLIC_GOOGLE_SEARCH === 'on';

/** A Google result. Never save name/area to the database: Google's terms only allow storing the place ID. */
export type GooglePlace = { placeId: string; name: string; area: string | null };

/** Google bills a run of searches plus the final pick as one session; it asks for a v4 UUID. */
export const newSessionToken = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0; // billing id, not a secret, so Math.random is fine
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

export async function searchGoogle(input: string, sessionToken: string): Promise<GooglePlace[]> {
  const { data, error } = await supabase.functions.invoke('places', {
    body: { action: 'autocomplete', input, sessionToken },
  });
  if (error) throw error;
  return data.suggestions;
}

/** Live name + area for each Google place ID. Each ID is one billed Google request. */
export async function googleDetails(
  placeIds: string[],
  sessionToken?: string,
): Promise<(GooglePlace & { lat: number | null; lng: number | null })[]> {
  if (placeIds.length === 0) return [];
  const { data, error } = await supabase.functions.invoke('places', {
    body: { action: 'details', placeIds, sessionToken },
  });
  if (error) throw error;
  return data.places;
}

export type GoogleContact = { phone: string | null; dial: string | null; openNow: boolean | null; hours: string[] };

/** Phone and weekly hours ("Monday: 8:00 AM – 10:00 PM", Monday first) for one spot. One billed Google request. */
export async function googleContact(placeId: string): Promise<GoogleContact> {
  const { data, error } = await supabase.functions.invoke('places', { body: { action: 'contact', placeId } });
  if (error) throw error;
  return data;
}

/** A Google cafe with its location, for map pins. Shown only; never stored except the place ID. */
export type GooglePin = GooglePlace & { lat: number; lng: number; openNow: boolean | null; rating: number | null; ratingCount: number };

/** Google cafes inside a circle (meters), for "Search here" on the map. */
export async function searchGoogleNearby(lat: number, lng: number, radius: number): Promise<GooglePin[]> {
  const { data, error } = await supabase.functions.invoke('places', { body: { action: 'nearby', lat, lng, radius } });
  if (error) throw error;
  return data.places;
}

export type GoogleRating = { rating: number; count: number };
// Looked up once per spot per app session (null = Google has no match), so scrolling Explore doesn't re-bill.
const ratingCache = new Map<string, GoogleRating | null>();
const asking = new Set<string>(); // already on the way, so panning again before Google answers doesn't ask twice
const failedAt = new Map<string, number>(); // Google errored (often a quota); wait RETRY_MS before asking again
const RETRY_MS = 10 * 60 * 1000;
// Comes with the ratings call, for Explore's Nearby rows.
// shortcut: kept for the whole app run, so it can be an hour out of date; refetch on focus if that matters.
const openCache = new Map<string, boolean>();
/** Whether Google says this Bevvy spot is open now; undefined when unknown. Filled by googleRatings. */
export const googleOpenNow = (spotId: string) => openCache.get(spotId);

/**
 * Google's star rating for Bevvy spots, keyed by place id: by Google ID when the spot has one, else a name match
 * within 300 m of its pin. Testing only (GOOGLE_SEARCH), shown live and never stored, like all Google data.
 */
export async function googleRatings(
  spots: { id: string; name: string | null; lat: number | null; lng: number | null; google_place_id?: string | null }[],
): Promise<Map<string, GoogleRating>> {
  const ask = spots
    .filter(
      (s) =>
        !ratingCache.has(s.id) &&
        !asking.has(s.id) &&
        Date.now() - (failedAt.get(s.id) ?? 0) > RETRY_MS &&
        (s.google_place_id || (s.name && s.lat !== null && s.lng !== null)),
    )
    .slice(0, 20); // the function's limit; the rest are asked for on the next call
  if (GOOGLE_SEARCH && ask.length) {
    for (const s of ask) asking.add(s.id);
    const { data, error } = await supabase.functions.invoke('places', {
      body: {
        action: 'ratings',
        spots: ask.map((s) => ({ key: s.id, placeId: s.google_place_id ?? undefined, name: s.name, lat: s.lat, lng: s.lng })),
      },
    });
    for (const s of ask) asking.delete(s.id);
    if (error) for (const s of ask) failedAt.set(s.id, Date.now());
    else {
      // Remember "no rating" only for spots Google actually answered; failed ones (often a quota) wait RETRY_MS.
      const failed = new Set<string>(data.failed ?? []);
      for (const s of ask) {
        if (failed.has(s.id)) failedAt.set(s.id, Date.now());
        else ratingCache.set(s.id, null);
      }
      for (const r of (data.ratings ?? []) as { key: string; rating: number | null; count: number; openNow: boolean | null }[]) {
        if (r.rating) ratingCache.set(r.key, { rating: r.rating, count: r.count });
        if (r.openNow !== null) openCache.set(r.key, r.openNow);
      }
    }
  }
  const out = new Map<string, GoogleRating>();
  for (const s of spots) {
    const r = ratingCache.get(s.id);
    if (r) out.set(s.id, r);
  }
  return out;
}

/** An OpenStreetMap result. ODbL allows saving all of it, with "© OpenStreetMap contributors" credit. */
export type OsmPlace = { osmId: string; name: string; area: string | null; lat: number; lng: number };

type PhotonFeature = {
  properties: {
    osm_type: string;
    osm_id: number;
    name?: string;
    locality?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
    countrycode?: string;
  };
  geometry: { coordinates: [number, number] }; // [lng, lat]
};

const OSM_TAGS = ['amenity:cafe', 'shop:coffee', 'shop:tea'];
// shortcut: searches center on Metro Manila when location is off; change if Bevvy launches outside the Philippines.
const METRO_MANILA = { lat: 14.5995, lng: 120.9842 };

// shortcut: public Photon server is free but best-effort (fair use, no guarantee); move to Geoapify or self-hosted Photon when traffic grows.
export async function searchOsm(q: string, near: { lat: number; lng: number } | null): Promise<OsmPlace[]> {
  const center = near ?? METRO_MANILA; // ranks cafes near this point first
  const params = [
    `q=${encodeURIComponent(q)}`,
    'limit=20', // fetch extra so Philippine matches below foreign ones survive the trim to 8
    `lat=${center.lat}`,
    `lon=${center.lng}`,
    // Stronger, city-wide pull toward the center: in testing, "matcha" went from 2 to 5 Manila-area hits.
    'zoom=10',
    'location_bias_scale=0.1',
    ...OSM_TAGS.map((t) => `osm_tag=${t}`),
  ];
  const res = await fetch(`https://photon.komoot.io/api/?${params.join('&')}`);
  if (!res.ok) throw new Error(`OpenStreetMap search failed (${res.status})`);
  const data: { features: PhotonFeature[] } = await res.json();
  const named = data.features.filter((f) => f.properties.name);
  // Rough squared distance; fine for ranking within one country.
  const dist = (f: PhotonFeature) =>
    (f.geometry.coordinates[1] - center.lat) ** 2 + (f.geometry.coordinates[0] - center.lng) ** 2;
  // Philippine cafes first, nearest to the center (Metro Manila by default) first; then the rest in Photon's order.
  return [
    ...named.filter((f) => f.properties.countrycode === 'PH').sort((a, b) => dist(a) - dist(b)),
    ...named.filter((f) => f.properties.countrycode !== 'PH'),
  ]
    .slice(0, 8)
    .map(({ properties: p, geometry }) => ({
      osmId: `${p.osm_type}${p.osm_id}`,
      name: p.name!,
      area: [p.locality ?? p.district, p.city ?? p.county ?? p.state].filter(Boolean).join(', ') || p.country || null,
      lat: geometry.coordinates[1],
      lng: geometry.coordinates[0],
    }));
}

/** Bevvy's own row for a Google or OSM place, created on first use. Google rows store only the ID. */
export async function placeRowFor(
  match: { google_place_id: string } | { osm_id: string },
  fields: { name?: string; area?: string | null; lat?: number; lng?: number } = {},
): Promise<string> {
  const [column, value] = Object.entries(match)[0];
  const find = () => supabase.from('places').select('id').eq(column, value).maybeSingle();

  const found = await find();
  if (found.data) return found.data.id;

  const { data, error } = await supabase
    .from('places')
    .insert({ kind: 'venue', ...match, ...fields })
    .select('id')
    .single();
  if (!error) return data.id;

  // Someone else added it between our check and insert: use theirs.
  if (error.code === '23505') {
    const again = await find();
    if (again.data) return again.data.id;
  }
  throw error;
}
