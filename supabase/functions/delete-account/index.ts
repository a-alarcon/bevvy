// Deletes the signed-in user's account (design p.48): their photos in storage, then the auth user.
// Everything else (profile, sips, lists, likes, follows, blocks...) goes with it through "on delete cascade".
import { createClient } from 'npm:@supabase/supabase-js@2';

const url = Deno.env.get('SUPABASE_URL')!;
const anon = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!);
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);

  // Only ever deletes the account the token belongs to; there is no way to name another user.
  const token = req.headers.get('Authorization')?.replace(/^Bearer /, '') ?? '';
  const { data: auth } = await anon.auth.getUser(token);
  const userId = auth.user?.id;
  if (!userId) return json({ error: 'Sign in required' }, 401);

  // Photos first: once the user is gone their sip_photos rows (and so the paths) are gone too.
  const { data: photos, error: listError } = await admin.from('sip_photos').select('path').eq('user_id', userId);
  if (listError) return json({ error: listError.message }, 500);
  const paths = (photos ?? []).map((p) => p.path);
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await admin.storage.from('sip-photos').remove(paths.slice(i, i + 100));
    if (error) return json({ error: `Could not remove photos: ${error.message}` }, 500);
  }

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return json({ error: error.message }, 500);
  return json({ deleted: true });
});
