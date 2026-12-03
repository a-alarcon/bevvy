import { router } from 'expo-router';
import { Alert } from 'react-native';

import { showConfirm } from '@/components/dialogs';
import { supabase } from '@/lib/supabase';

/** "Block Arlson?" (design p.49). Blocking also ends follows both ways; the other person isn't told. */
export function confirmBlock(userId: string, name: string, onBlocked: () => void) {
  showConfirm({
    title: `Block ${name}?`,
    message: "They won't see your profile or sips, and you won't see theirs. They won't be told.",
    confirmLabel: 'Block',
    destructive: true,
    onConfirm: async () => {
      const { error } = await supabase.rpc('block_user', { target: userId });
      if (error) Alert.alert('Could not block', error.message);
      else onBlocked();
    },
  });
}

export async function unblock(userId: string) {
  const { error } = await supabase.from('blocks').delete().eq('blocked_id', userId);
  if (error) Alert.alert('Could not unblock', error.message);
  return !error;
}

export const openReport = (type: 'user' | 'sip' | 'comment', id: string, name: string) =>
  router.push({ pathname: '/report', params: { type, id, name } });
