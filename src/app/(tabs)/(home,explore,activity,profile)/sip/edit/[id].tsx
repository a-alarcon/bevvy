import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/back-header';
import { SipForm, type SipFields } from '@/components/sip-form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import { savePhotos } from '@/lib/photos';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

type Loaded = SipFields & { places: { name: string | null; area: string | null } | null; sip_photos: { path: string }[] };

// shortcut: the spot can't be changed here; delete and re-log to move a sip to another cafe.
export default function EditSipScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { userId } = useProfile();
  const [sip, setSip] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('sips')
      .select('drink_name, drink_type, taste, value, ambiance, notes, visibility, order_method, served, milk, sweetness, flavors, price, per_drink, extra_drinks, tagged, invited, sipped_on, places(name, area), sip_photos(path, created_at)')
      .order('created_at', { referencedTable: 'sip_photos' })
      .eq('id', id)
      .single()
      .then(({ data, error }) => {
        setError(error?.message ?? null);
        setSip(data as Loaded | null);
      });
  }, [id]);

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="Edit sip" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
          {error && <ThemedText style={{ color: theme.error }}>{error}</ThemedText>}
          {sip && (
            <>
              <View style={[styles.card, { backgroundColor: theme.card }]}>
                <ThemedText style={{ fontWeight: '600' }}>{sip.places?.name}</ThemedText>
                {sip.places?.area && <ThemedText type="small">{sip.places.area}</ThemedText>}
              </View>
              <SipForm
                initial={sip}
                initialPhotos={sip.sip_photos.map((p) => ({ uri: p.path, path: p.path }))}
                submitLabel="Save changes"
                onSubmit={async (fields, photos) => {
                  if (!userId) return 'Not signed in.';
                  // RLS only lets you update your own sips.
                  const { error } = await supabase.from('sips').update(fields).eq('id', id);
                  if (error) return error.message;
                  try {
                    await savePhotos(userId, id, photos, sip.sip_photos.map((p) => p.path));
                  } catch (e) {
                    return `Saved, but photos did not update: ${e instanceof Error ? e.message : e}`;
                  }
                  router.back();
                  return null;
                }}
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 20, padding: 20 },
  card: { gap: 2, padding: 14, borderRadius: 14 },
});
