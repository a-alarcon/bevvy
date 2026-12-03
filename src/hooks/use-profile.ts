import { useSyncExternalStore } from 'react';

import { supabase } from '@/lib/supabase';

export type Profile = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  bio?: string | null; // these three come from 20261203000000_profile_details.sql
  home_city?: string | null;
  instagram?: string | null;
  activity_read_at?: string; // from 20261204010000_activity_read_at.sql
  hidden_sections?: string[]; // from 20261205000000_profile_hidden_sections.sql
  loves?: string[]; // these four come from 20261211000000_onboarding.sql
  go_to_drinks?: string[];
  sweetness?: number | null;
  onboarded?: boolean;
};

// One shared copy so any screen can refresh it (e.g. after saving a username) and the root layout sees it.
let state: { userId: string | null; profile: Profile | null } = { userId: null, profile: null };
const listeners = new Set<() => void>();

/** Reloads the signed-in user's profile. profile is null if signed out or it could not load. */
export async function refreshProfile() {
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth.session?.user.id ?? null;
  // '*' so this still loads if a newer migration hasn't been run yet.
  const { data } = userId ? await supabase.from('profiles').select('*').eq('id', userId).maybeSingle() : { data: null };
  state = { userId, profile: data };
  listeners.forEach((l) => l());
}

/** userId says whose profile this is, so a stale one from a previous account can be spotted. */
export function useProfile() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}
