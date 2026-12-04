import { useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

/** Someone on a sip post: tagged, or cross-posting it (sips.tagged / invited / collab_ids). */
export type Person = { id: string; username: string | null; display_name: string | null };

export const nameOf = (p: Person) => p.display_name || p.username || 'Someone';

/** For .or(): sips this person posted, plus cross-posts they accepted. */
export const postedBy = (userId: string) => `user_id.eq.${userId},collab_ids.cs.{${userId}}`;

// Names change rarely; one copy per app run saves a lookup on every feed refresh.
const known = new Map<string, Person>();

/** Profiles for these ids. Deleted accounts, and people who blocked you, simply don't come back. */
export async function loadPeople(ids: string[]) {
  const missing = [...new Set(ids)].filter((id) => !known.has(id));
  if (missing.length) {
    const { data } = await supabase.from('profiles').select('id, username, display_name').in('id', missing);
    for (const p of data ?? []) known.set(p.id, p);
  }
  return new Map(ids.flatMap((id) => (known.has(id) ? [[id, known.get(id) as Person] as const] : [])));
}

/** Names for the people on some posts, loaded once per set of ids. */
export function usePeople(ids: string[]) {
  const key = [...new Set(ids)].sort().join(',');
  const [people, setPeople] = useState(new Map<string, Person>());
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    loadPeople(key.split(',')).then((p) => !cancelled && setPeople(p));
    return () => {
      cancelled = true;
    };
  }, [key]);
  return people;
}

/** People you follow, for the "With friends" picker. */
export async function loadFollowing(userId: string) {
  const { data } = await supabase
    .from('follows')
    .select('person:profiles!follows_followee_id_fkey(id, username, display_name)')
    .eq('follower_id', userId);
  // Supabase types to-one joins as arrays without generated DB types; they are single objects at runtime.
  const people = ((data ?? []) as unknown as { person: Person | null }[]).flatMap((r) => (r.person ? [r.person] : []));
  for (const p of people) known.set(p.id, p);
  return people.sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
}

/** "Mia", "Mia & Ken", or "Mia, Ken + 2 more". */
export function namesText(people: Person[]) {
  const names = people.map(nameOf);
  if (names.length <= 2) return names.join(' & ');
  return `${names.slice(0, 2).join(', ')} + ${names.length - 2} more`;
}
