import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Linking, Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

export type EventKind = 'popup' | 'event' | 'market';
export type Attendee = { user_id: string; status: 'interested' | 'going' };
export type BevvyEvent = {
  id: string;
  name: string;
  kind: EventKind;
  address: string | null;
  starts_at: string;
  ends_at: string;
  about: string | null;
  free: boolean;
  drink_type: string | null;
  poster_url: string | null;
  venue: { id: string; name: string | null; area: string | null; lat: number | null; lng: number | null } | null;
  event_attendees: Attendee[];
};

// shortcut: pulls every attendee row to count them; switch to a counts view when events get big.
export const EVENT_COLUMNS =
  'id, name, kind, address, starts_at, ends_at, about, free, drink_type, poster_url, venue:places!events_venue_id_fkey(id, name, area, lat, lng), event_attendees(user_id, status)';

export const KIND_LABEL: Record<EventKind, string> = { popup: 'Pop-up', event: 'Event', market: 'Market' };

/** "Makati Matcha Fest" venue line: "Matcha Later · Makati", or the free-text address. */
export const whereText = (e: BevvyEvent) =>
  e.venue ? [e.venue.name ?? 'Google Maps spot', e.venue.area?.split(',').pop()?.trim()].filter(Boolean).join(' · ') : (e.address ?? '');

const day = (d: Date) => d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const time = (d: Date) => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/** "Sat, Nov 22 · 10:00 AM – 6:00 PM", or "Sat, Nov 22 – Sun, Nov 23 · 10:00 AM" across days. */
export function whenText(e: BevvyEvent) {
  const s = new Date(e.starts_at);
  const t = new Date(e.ends_at);
  return s.toDateString() === t.toDateString() ? `${day(s)} · ${time(s)} – ${time(t)}` : `${day(s)} – ${day(t)} · ${time(s)}`;
}

export const counts = (e: BevvyEvent) => ({
  going: e.event_attendees.filter((a) => a.status === 'going').length,
  interested: e.event_attendees.filter((a) => a.status === 'interested').length,
});

export const isPast = (e: BevvyEvent) => new Date(e.ends_at).getTime() < Date.now();
/** Whole calendar days until it starts: 0 today (or already on), 1 tomorrow. */
export function daysUntil(e: BevvyEvent) {
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((day(new Date(e.starts_at)) - day(new Date())) / 86_400_000);
}
export const hasStarted = (e: BevvyEvent) => new Date(e.starts_at).getTime() <= Date.now();

/** Upcoming and ongoing events, soonest first. */
export async function loadUpcoming(limit = 50) {
  const { data, error } = await supabase
    .from('events')
    .select(EVENT_COLUMNS)
    .gte('ends_at', new Date().toISOString())
    .order('starts_at')
    .limit(limit);
  return { events: (data as unknown as BevvyEvent[] | null) ?? [], error: error?.message ?? null };
}

export function openDirections(name: string, lat: number | null, lng: number | null) {
  const label = encodeURIComponent(name);
  const at = lat !== null && lng !== null ? `${lat},${lng}` : null;
  Linking.openURL(
    Platform.select({
      ios: `https://maps.apple.com/?q=${label}${at ? `&ll=${at}` : ''}`,
      default: `https://www.google.com/maps/search/?api=1&query=${at ?? label}`,
    }),
  );
}

// "20261122T020000Z": the UTC form both Google Calendar links and .ics files take.
const utc = (iso: string) =>
  new Date(iso)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');

/** Opens Google Calendar's "new event" page, filled in. Works without the Google app (falls back to the browser). */
export function addToGoogleCalendar(e: BevvyEvent) {
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: e.name,
    dates: `${utc(e.starts_at)}/${utc(e.ends_at)}`,
    location: [whereText(e), e.address].filter(Boolean).join(', '),
    details: e.about ?? '',
  });
  Linking.openURL(`https://calendar.google.com/calendar/render?${q}`);
}

/**
 * Writes a standard calendar file and hands it to the share sheet, where Calendar, Outlook and others can open it.
 * shortcut: no direct "Add to Calendar" dialog: expo-calendar isn't in Expo Go; switch to it with a development build.
 */
export async function shareCalendarFile(e: BevvyEvent) {
  // Calendar text escapes backslashes, commas, semicolons and line breaks.
  const esc = (t: string) =>
    t
      .replace(/\\/g, '\\\\')
      .replace(/[,;]/g, (c) => `\\${c}`)
      .replace(/\r?\n/g, '\\n');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Bevvy//Events//EN',
    'BEGIN:VEVENT',
    `UID:${e.id}@bevvy`,
    `DTSTAMP:${utc(new Date().toISOString())}`,
    `DTSTART:${utc(e.starts_at)}`,
    `DTEND:${utc(e.ends_at)}`,
    `SUMMARY:${esc(e.name)}`,
    `LOCATION:${esc([whereText(e), e.address].filter(Boolean).join(', '))}`,
    ...(e.about ? [`DESCRIPTION:${esc(e.about)}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const file = new File(Paths.cache, 'bevvy-event.ics');
  file.create({ overwrite: true });
  file.writeSync(ics);
  await Sharing.shareAsync(file.uri, { mimeType: 'text/calendar', UTI: 'com.apple.ical.ics', dialogTitle: 'Add to calendar' });
}
