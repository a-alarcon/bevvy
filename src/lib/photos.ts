import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { newSessionToken } from '@/lib/places';
import { supabase } from '@/lib/supabase';

const BUCKET = 'sip-photos';
export const MAX_PHOTOS = 4;

/** A photo in the sip form: path is set once it is uploaded, uri for a fresh pick from the phone. */
export type PhotoDraft = { uri: string; path?: string; width?: number };

export const photoUrl = (path: string) => supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

/** Shrinks to at most 1280px wide (keeps the free 1 GB of Storage going a long way) and uploads. */
async function upload(userId: string, sipId: string, { uri, width }: PhotoDraft): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  if (!width || width > 1280) context.resize({ width: 1280, height: null }); // never enlarge small photos
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
  const bytes = await new File(saved.uri).bytes();

  const path = `${userId}/${sipId}/${newSessionToken()}.jpg`; // random name; not a secret, just unguessable
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: 'image/jpeg' });
  if (error) throw error;
  return path;
}

/**
 * Makes the sip's photos match `photos`: uploads new picks, removes ones taken out.
 * `before` is the paths the sip had when the form opened.
 */
export async function savePhotos(userId: string, sipId: string, photos: PhotoDraft[], before: string[] = []) {
  const kept = new Set(photos.flatMap((p) => (p.path ? [p.path] : [])));
  const removed = before.filter((p) => !kept.has(p));
  if (removed.length) {
    const { error } = await supabase.from('sip_photos').delete().in('path', removed);
    if (error) throw error;
    await supabase.storage.from(BUCKET).remove(removed); // a leftover file is harmless, so this error is ignored
  }
  // One at a time so they keep the order they were picked in.
  for (const p of photos) {
    if (p.path) continue;
    const path = await upload(userId, sipId, p);
    const { error } = await supabase.from('sip_photos').insert({ sip_id: sipId, path });
    if (error) throw error;
  }
}
