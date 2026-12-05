// Bevvy's only path to Google Places, so the API key never ships inside the app.
// Paste into Supabase Dashboard > Edge Functions > places. Needs the secret GOOGLE_MAPS_API_KEY.
import { createClient } from 'npm:@supabase/supabase-js@2';

const KEY = Deno.env.get('GOOGLE_MAPS_API_KEY');
const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!);
const BASE = 'https://places.googleapis.com/v1';
// Google allows at most 5. shortcut: boba/milk-tea shops typed differently won't show; people can add them by hand.
const CAFE_TYPES = ['cafe', 'coffee_shop', 'tea_house', 'juice_shop', 'dessert_shop'];
const PLACE_ID = /^[A-Za-z0-9_-]{10,300}$/;
const TOKEN = /^[A-Za-z0-9-]{1,36}$/;
const MAX_DETAILS = 50; // each lookup is a billed Google "Pro" request
const MAX_RATINGS = 20; // one Explore screen of spots; each is a billed Google "Enterprise" request
const MATCH_METERS = 300; // a name match farther than this from our pin is probably another branch
const NEAR_METERS = 150; // Nearby fallback: our pin is on the cafe's building, Google's point is usually within this

/** Straight-line meters between two points (haversine). */
function meters(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.latitude - a.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(((b.longitude - a.longitude) * rad) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

type Prediction = {
  placeId: string;
  structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } };
};

Deno.serve(async (req) => {
  if (!KEY) return json({ error: 'GOOGLE_MAPS_API_KEY is not set' }, 500);

  // Only signed-in Bevvy users may spend Google requests. Checked here because the dashboard's
  // "Verify JWT" switch doesn't cover projects on the new publishable keys.
  const token = req.headers.get('Authorization')?.replace(/^Bearer /, '') ?? '';
  const { data: auth } = await supabase.auth.getUser(token);
  if (!auth.user) return json({ error: 'Sign in required' }, 401);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Expected a JSON body' }, 400);
  }
  const sessionToken =
    typeof body.sessionToken === 'string' && TOKEN.test(body.sessionToken) ? body.sessionToken : undefined;

  if (body.action === 'autocomplete') {
    const input = typeof body.input === 'string' ? body.input.trim().slice(0, 100) : '';
    if (input.length < 2) return json({ suggestions: [] });

    const res = await fetch(`${BASE}/places:autocomplete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': KEY,
        'X-Goog-FieldMask': 'suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat',
      },
      body: JSON.stringify({ input, sessionToken, includedPrimaryTypes: CAFE_TYPES }),
    });
    if (!res.ok) return json({ error: `Google search failed (${res.status}): ${await res.text()}` }, 502);

    const data = await res.json();
    const suggestions = (data.suggestions ?? [])
      .map((s: { placePrediction?: Prediction }) => s.placePrediction)
      .filter(Boolean)
      .map((p: Prediction) => ({
        placeId: p.placeId,
        name: p.structuredFormat?.mainText?.text ?? '',
        area: p.structuredFormat?.secondaryText?.text ?? null,
      }));
    return json({ suggestions });
  }

  if (body.action === 'details') {
    const raw = Array.isArray(body.placeIds) ? body.placeIds : [];
    const ids = [...new Set(raw.filter((id): id is string => typeof id === 'string' && PLACE_ID.test(id)))];
    if (ids.length > MAX_DETAILS) return json({ error: `At most ${MAX_DETAILS} places per call` }, 400);

    const places = await Promise.all(
      ids.map(async (id) => {
        // A sessionToken here closes the search session, so its searches aren't billed one by one.
        const url = `${BASE}/places/${id}` + (sessionToken ? `?sessionToken=${sessionToken}` : '');
        const res = await fetch(url, {
          headers: { 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': 'id,displayName,shortFormattedAddress,location' },
        });
        if (!res.ok) return null;
        const p = await res.json();
        return {
          placeId: p.id,
          name: p.displayName?.text ?? '',
          area: p.shortFormattedAddress ?? null,
          lat: p.location?.latitude ?? null, // shown only, never stored
          lng: p.location?.longitude ?? null,
        };
      }),
    );
    return json({ places: places.filter(Boolean) });
  }

  // Phone and opening hours for one spot's Details card. Shown live, never stored (Google's terms).
  if (body.action === 'contact') {
    const id = typeof body.placeId === 'string' && PLACE_ID.test(body.placeId) ? body.placeId : null;
    if (!id) return json({ error: 'Bad place ID' }, 400);
    const res = await fetch(`${BASE}/places/${id}`, {
      headers: {
        'X-Goog-Api-Key': KEY,
        'X-Goog-FieldMask': 'nationalPhoneNumber,internationalPhoneNumber,regularOpeningHours,currentOpeningHours',
      },
    });
    if (!res.ok) return json({ error: `Google lookup failed (${res.status}): ${await res.text()}` }, 502);
    const p = await res.json();
    return json({
      phone: p.nationalPhoneNumber ?? null,
      dial: p.internationalPhoneNumber ?? null, // for the tel: link
      openNow: p.currentOpeningHours?.openNow ?? null,
      hours: p.regularOpeningHours?.weekdayDescriptions ?? [], // "Monday: 8:00 AM – 10:00 PM", Monday first
    });
  }

  // "Search here" on the Explore map: cafes inside a circle. Results are shown, never stored (only IDs may be).
  if (body.action === 'nearby') {
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    const radius = Math.min(50000, Math.max(100, Number(body.radius) || 0)); // Google allows up to 50 km
    if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return json({ error: 'Bad location' }, 400);

    const res = await fetch(`${BASE}/places:searchNearby`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': KEY,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.shortFormattedAddress,places.location,places.currentOpeningHours.openNow,places.rating,places.userRatingCount',
      },
      body: JSON.stringify({
        includedTypes: CAFE_TYPES,
        maxResultCount: 20,
        locationRestriction: { circle: { center: { latitude: lat, longitude: lng }, radius } },
      }),
    });
    if (!res.ok) return json({ error: `Google search failed (${res.status}): ${await res.text()}` }, 502);

    const data = await res.json();
    const places = (data.places ?? []).map(
      (p: {
        id: string;
        displayName?: { text?: string };
        shortFormattedAddress?: string;
        location?: { latitude: number; longitude: number };
        currentOpeningHours?: { openNow?: boolean };
        rating?: number;
        userRatingCount?: number;
      }) => ({
        placeId: p.id,
        name: p.displayName?.text ?? '',
        area: p.shortFormattedAddress ?? null,
        lat: p.location?.latitude ?? null,
        lng: p.location?.longitude ?? null,
        openNow: p.currentOpeningHours?.openNow ?? null,
        rating: p.rating ?? null,
        ratingCount: p.userRatingCount ?? 0,
      }),
    );
    return json({ places: places.filter((p: { lat: number | null }) => p.lat !== null) });
  }

  // Google's star rating for Bevvy spots with few reviews, so Explore can lean on it until Bevvy has enough,
  // plus whether the spot is open now for Explore's Nearby rows.
  // By place ID when we have one, else the best name match near our pin. Shown live, never stored (Google's terms).
  if (body.action === 'ratings') {
    type Ask = { key: string; placeId?: string; name?: string; lat?: number; lng?: number };
    type Hit = { rating?: number; userRatingCount?: number; currentOpeningHours?: { openNow?: boolean } };
    const hit = (key: string, p: Hit) => {
      const openNow = p.currentOpeningHours?.openNow ?? null;
      return p.rating || openNow !== null ? { key, rating: p.rating ?? null, count: p.userRatingCount ?? 0, openNow } : null;
    };
    const asks = (Array.isArray(body.spots) ? body.spots : [])
      .filter((x): x is Ask => !!x && typeof (x as Ask).key === 'string' && (x as Ask).key.length <= 64)
      .slice(0, MAX_RATINGS);

    const FAIL = 'fail' as const; // Google errored (often a quota): the app should ask again later, not remember "no rating"
    const fold = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, '');

    // Fallback when the per-place lookup is out of quota: Nearby Search is billed separately, so it often still works.
    // First by name near our pin (finds it in busy blocks and when our pin is a building off), then the cafes
    // nearest the pin. Picks the spot by Google ID, else by name.
    const viaNearby = async (a: Ask, at: { latitude: number; longitude: number }) => {
      type Found = Hit & { id: string; displayName?: { text?: string }; location?: { latitude: number; longitude: number } };
      const mask = 'places.id,places.displayName,places.location,places.rating,places.userRatingCount,places.currentOpeningHours.openNow';
      const name = fold(typeof a.name === 'string' ? a.name : '');
      const pick = (places: Found[]) =>
        places.find((x) => a.placeId && x.id === a.placeId) ??
        (name.length >= 3
          ? places.find((x) => {
              const g = fold(x.displayName?.text ?? ''); // "Sulok" vs our "Sulok Coffee": either name may be the longer
              // a same-name match farther off is probably another branch
              const near = !!x.location && meters(at, x.location) <= NEAR_METERS * 4;
              return near && g.length >= 3 && (g.includes(name) || name.includes(g));
            })
          : undefined);
      const search = (path: string, body: unknown) =>
        fetch(`${BASE}/${path}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': mask },
          body: JSON.stringify(body),
        });
      let anyOk = false;
      if (typeof a.name === 'string' && a.name.trim()) {
        const res = await search('places:searchText', {
          textQuery: a.name.trim().slice(0, 100),
          pageSize: 5,
          locationBias: { circle: { center: at, radius: NEAR_METERS * 4 } },
        });
        if (res.ok) {
          anyOk = true;
          const p = pick((await res.json()).places ?? []);
          if (p) return hit(a.key, p);
        }
      }
      const res = await search('places:searchNearby', {
        includedTypes: CAFE_TYPES, // without it, offices and shops fill the 20 slots in busy blocks
        maxResultCount: 20,
        rankPreference: 'DISTANCE',
        locationRestriction: { circle: { center: at, radius: NEAR_METERS } },
      });
      if (!res.ok) return anyOk ? null : FAIL;
      const p = pick((await res.json()).places ?? []);
      return p ? hit(a.key, p) : null;
    };

    const found = await Promise.all(
      asks.map(async (a) => {
        const at = { latitude: Number(a.lat), longitude: Number(a.lng) };
        const hasPin = Math.abs(at.latitude) <= 90 && Math.abs(at.longitude) <= 180 && !(at.latitude === 0 && at.longitude === 0);
        if (typeof a.placeId === 'string' && PLACE_ID.test(a.placeId)) {
          const res = await fetch(`${BASE}/places/${a.placeId}`, {
            headers: { 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': 'rating,userRatingCount,currentOpeningHours.openNow' },
          });
          if (res.ok) return hit(a.key, await res.json());
          return hasPin ? viaNearby(a, at) : FAIL;
        }
        const name = typeof a.name === 'string' ? a.name.trim().slice(0, 100) : '';
        if (!name || !hasPin) return null;
        const res = await fetch(`${BASE}/places:searchText`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': KEY,
            'X-Goog-FieldMask': 'places.location,places.rating,places.userRatingCount,places.currentOpeningHours.openNow',
          },
          body: JSON.stringify({ textQuery: name, pageSize: 1, locationBias: { circle: { center: at, radius: MATCH_METERS } } }),
        });
        if (!res.ok) return viaNearby(a, at);
        const p = (await res.json()).places?.[0];
        if (!p?.location || meters(at, p.location) > MATCH_METERS) return null;
        return hit(a.key, p);
      }),
    );
    const failed = asks.filter((_, i) => found[i] === FAIL).map((a) => a.key);
    return json({ ratings: found.filter((f) => f && f !== FAIL), failed });
  }

  return json({ error: 'Unknown action' }, 400);
});
