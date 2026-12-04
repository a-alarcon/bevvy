import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useSyncExternalStore } from 'react';
import { Alert } from 'react-native';

import { refreshProfile } from '@/hooks/use-profile';
import { newSessionToken } from '@/lib/places';
import { supabase } from '@/lib/supabase';

const BUCKET = 'avatars';

export const avatarUrl = (path: string) => supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

// Every Avatar asks for its person's photo here. Asks made in the same moment go out as one query, and each
// person is looked up once per app run (null = no photo), so a feed of 30 avatars is one request.
const paths = new Map<string, string | null>();
const waiting = new Set<string>();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;

const notify = () => listeners.forEach((l) => l());

function ask(userId: string) {
  if (paths.has(userId) || waiting.has(userId)) return;
  waiting.add(userId);
  timer ??= setTimeout(async () => {
    timer = null;
    const ids = [...waiting];
    waiting.clear();
    const { data, error } = await supabase.from('profiles').select('id, avatar_url').in('id', ids);
    if (error) return; // try again the next time an Avatar for them appears
    for (const id of ids) paths.set(id, null); // blocked or deleted people come back as no photo
    for (const p of data ?? []) paths.set(p.id, p.avatar_url);
    notify();
  }, 0);
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** The storage path of someone's photo; undefined while loading, null when they have none. */
export function useAvatarPath(userId: string | null | undefined) {
  useEffect(() => {
    if (userId) ask(userId);
  }, [userId]);
  return useSyncExternalStore(subscribe, () => (userId ? paths.get(userId) : null));
}

/** Pick a square photo, shrink it to 512px, upload it and make it your profile photo. Returns false if cancelled. */
export async function changeAvatar(userId: string): Promise<boolean> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
  if (picked.canceled || !picked.assets[0]) return false;
  try {
    const image = await ImageManipulator.manipulate(picked.assets[0].uri).resize({ width: 512, height: 512 }).renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
    const path = `${userId}/${newSessionToken()}.jpg`; // a new name each time, so phones don't show the old cached photo
    const { error: upErr } = await supabase.storage
      .from(BUCKET)
      .upload(path, await new File(saved.uri).bytes(), { contentType: 'image/jpeg' });
    if (upErr) throw upErr;
    await setAvatar(userId, path);
    return true;
  } catch (e) {
    Alert.alert('Could not change your photo', e instanceof Error ? e.message : String(e));
    return false;
  }
}

/** Point your profile at a new photo (or none) and delete the old file. */
export async function setAvatar(userId: string, path: string | null) {
  const { data: before } = await supabase.from('profiles').select('avatar_url').eq('id', userId).single();
  const { error } = await supabase.from('profiles').update({ avatar_url: path }).eq('id', userId);
  if (error) throw error;
  if (before?.avatar_url && before.avatar_url !== path) await supabase.storage.from(BUCKET).remove([before.avatar_url]); // a leftover file is harmless
  paths.set(userId, path);
  notify();
  refreshProfile();
}
