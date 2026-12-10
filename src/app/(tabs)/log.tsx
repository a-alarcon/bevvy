import 'expo-sqlite/localStorage/install';
import * as Network from 'expo-network';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useEffectEvent, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { showConfirm } from '@/components/dialogs';
import { Pressable } from '@/components/pressable';
import { GoogleAttribution } from '@/components/google-attribution';
import { SipForm, type SipFields } from '@/components/sip-form';
import { SpotPicker, type Place } from '@/components/spot-picker';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import { savePhotos, type PhotoDraft } from '@/lib/photos';
import { googleDetails } from '@/lib/places';
import { haptic } from '@/lib/preferences';
import { supabase } from '@/lib/supabase';
import { loadVisits } from '@/lib/visits';
import { fonts, useTheme } from '@/theme';

/** A sip that couldn't be posted, kept on the phone (design p.56). auto = post it by itself once back online. */
type Pending = { userId: string; place: Place; eventId: string | null; fields: SipFields; photos: PhotoDraft[]; auto: boolean };
const PENDING_KEY = 'bevvy.pendingSip';
function savedPending(): Pending | null {
  try {
    return JSON.parse(localStorage.getItem(PENDING_KEY) ?? 'null');
  } catch {
    return null;
  }
}
let posting = false; // one post at a time, so Retry and the automatic retry can't both post the same sip

// shortcut: modifiers (iced/hot, milk, sweetness) and flavors are asked only for the first drink; no menu items. Events are offered only when they run today (or you came from the event page).
// shortcut: a sip that reached Bevvy but whose reply was lost can post twice on retry; add a client-made id if that shows up.
// shortcut: waiting sips retry only while this tab is loaded, and draft photos are cache files the phone may clear; move to a background task if that bites.
export default function LogScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [place, setPlace] = useState<Place | null>(null);
  const { userId } = useProfile();
  const [formKey, setFormKey] = useState(0); // bumping it gives a fresh, empty form
  // From a cafe page (placeId) or a drink page (drinkName, drinkType).
  const { placeId, drinkName, drinkType, eventId } = useLocalSearchParams<{
    placeId?: string;
    drinkName?: string;
    drinkType?: string;
    eventId?: string;
  }>();
  // Kept with the spot they were loaded for, so changing spots never shows the old spot's events.
  const [found, setFound] = useState<{ spot: string; events: { id: string; name: string }[] } | null>(null);
  const [picked, setAtEvent] = useState<string | null>(null);
  const [draft, setDraftState] = useState<Pending | null>(savedPending);
  const [sheet, setSheet] = useState(false);
  const [opened, setOpened] = useState<Pending | null>(null); // a draft loaded back into the form
  const [retrying, setRetrying] = useState(false);
  const myDraft = draft && draft.userId === userId ? draft : null;
  const spotId = place?.id;
  const events = found && found.spot === spotId ? found.events : [];
  const atEvent = events.some((e) => e.id === picked) ? picked : null;

  // "Which event?" (design p.37): events at this spot today, and the one you came from.
  useEffect(() => {
    if (!spotId) return;
    let cancelled = false;
    (async () => {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date(start.getTime() + 86400000);
      const { data: joins } = await supabase.from('event_vendors').select('event_id').eq('place_id', spotId);
      const ids = [...(joins ?? []).map((j) => j.event_id), ...(eventId ? [eventId] : [])];
      const here = ids.length ? `venue_id.eq.${spotId},id.in.(${ids.join(',')})` : `venue_id.eq.${spotId}`;
      const { data } = await supabase.from('events').select('id, name, starts_at, ends_at').or(here).limit(20);
      if (cancelled) return;
      const today = (data ?? []).filter((e) => e.id === eventId || (new Date(e.starts_at) < end && new Date(e.ends_at) >= start));
      setFound({ spot: spotId, events: today });
      // Keep an event already picked here (e.g. from an opened draft), else the one you came from.
      setAtEvent((cur) => (today.some((e) => e.id === cur) ? cur : eventId && today.some((e) => e.id === eventId) ? eventId : null));
    })();
    return () => {
      cancelled = true;
    };
  }, [spotId, eventId]);

  // Drinks to pick from under the Drink field: the spot's menu, then names people logged there.
  const [menuOf, setMenuOf] = useState<{ spot: string; names: string[] } | null>(null);
  const menu = menuOf && menuOf.spot === spotId ? menuOf.names : []; // another spot's list never shows
  useEffect(() => {
    if (!spotId) return;
    let cancelled = false;
    (async () => {
      const { data: spot } = await supabase.from('places').select('brand').eq('id', spotId).single();
      const [official, logged] = await Promise.all([
        spot?.brand ? supabase.from('menu_items').select('name').eq('brand', spot.brand).order('sort') : null,
        supabase.from('sips').select('drink_name').eq('place_id', spotId).limit(200),
      ]);
      const names = [...(official?.data ?? []).map((m) => m.name), ...(logged.data ?? []).map((s) => s.drink_name)];
      const seen = new Set<string>();
      if (!cancelled) setMenuOf({ spot: spotId, names: names.filter((n) => n && !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase())) });
    })();
    return () => {
      cancelled = true;
    };
  }, [spotId]);

  // "Log a sip" on a cafe page opens this tab with that spot already picked.
  useEffect(() => {
    if (!placeId) return;
    let cancelled = false;
    supabase
      .from('places')
      .select('id, name, area, google_place_id')
      .eq('id', placeId)
      .single()
      .then(async ({ data }) => {
        if (!data || cancelled) return;
        if (data.name) return setPlace({ id: data.id, name: data.name, area: data.area, fromGoogle: false });
        // Google spots have no stored name: look it up live, else leave it for the picker.
        if (!data.google_place_id) return;
        const [g] = await googleDetails([data.google_place_id]).catch(() => []);
        if (g && !cancelled) setPlace({ id: data.id, name: g.name, area: g.area, fromGoogle: true });
      });
    return () => {
      cancelled = true;
    };
  }, [placeId]);

  function setDraft(d: Pending | null) {
    if (d) localStorage.setItem(PENDING_KEY, JSON.stringify(d));
    else localStorage.removeItem(PENDING_KEY);
    setDraftState(d);
  }

  function resetForm() {
    setPlace(null);
    setOpened(null);
    setFormKey((k) => k + 1);
  }

  /** Posts a sip. If Bevvy can't be reached, keeps it on the phone and shows the "Couldn't post" sheet. quiet = automatic retry. */
  async function post(p: Pending, quiet = false): Promise<string | null> {
    if (posting) return null;
    posting = true;
    try {
      const { data, error } = await supabase
        .from('sips')
        .insert({ ...p.fields, place_id: p.place.id, event_id: p.eventId })
        .select('id')
        .single();
      if (error) {
        const offline = (await Network.getNetworkStateAsync()).isConnected === false || /network|fetch/i.test(error.message);
        if (!offline) return error.message;
        setDraft({ ...p, auto: true });
        if (!quiet) setSheet(true);
        return null;
      }
      setDraft(null);
      setSheet(false);
      // The sip is saved either way; don't leave the form up, or posting again would duplicate it.
      await savePhotos(p.userId, data.id, p.photos).catch((e: Error) =>
        Alert.alert('Sip posted, photos did not upload', `${e.message}\n\nYou can add them with Edit sip.`),
      );
      if (quiet) {
        Alert.alert('Sip posted', `Your ${p.fields.drink_name} is up now that you're back online.`);
        return null;
      }
      // First sip at this cafe = a new passport stamp. Counted like the passport, so cross-posts that stamped you count too.
      const mine = (await loadVisits(p.userId)).visits.filter((v) => v.stamps);
      const atThisCafe = mine.filter((s) => s.place_id === p.place.id).length;
      // First sip at an event = its sticker, shown instead of the cafe stamp.
      const sticker = p.eventId && mine.filter((s) => s.event?.id === p.eventId).length === 1 ? p.eventId : null;
      const stampNumber = new Set(mine.map((s) => s.place_id)).size;
      haptic('success');
      resetForm();
      router.setParams({ placeId: undefined, drinkName: undefined, drinkType: undefined, eventId: undefined }); // so they can prefill again next time
      router.navigate('/(tabs)/(profile)/profile');
      if (sticker) {
        router.push({
          pathname: '/stamp/[id]',
          params: { id: p.place.id, n: String(stampNumber), day: p.fields.sipped_on, event: sticker },
        });
      } else if (atThisCafe === 1) {
        router.push({ pathname: '/stamp/[id]', params: { id: p.place.id, n: String(stampNumber), day: p.fields.sipped_on } });
      } else if (atThisCafe > 1) {
        // A repeat visit: no new stamp, so "Sip logged" with your taste profile's progress instead.
        router.push({ pathname: '/logged/[id]', params: { id: data.id, n: String(atThisCafe) } });
      }
      return null;
    } finally {
      posting = false;
    }
  }

  // "We'll try again when you're back online."
  const onOnline = useEffectEvent(() => {
    const d = savedPending();
    if (d?.auto && d.userId === userId) post(d, !sheet);
  });
  useEffect(() => {
    const sub = Network.addNetworkStateListener((s) => {
      if (s.isConnected) onOnline();
    });
    Network.getNetworkStateAsync().then((s) => s.isConnected && onOnline()); // also when the app opens already online
    return () => sub.remove();
  }, []);

  async function retryNow() {
    if (!myDraft) return;
    setRetrying(true);
    const message = await post(myDraft);
    setRetrying(false);
    if (message) Alert.alert("Couldn't post your sip", message);
  }

  const photoCount = myDraft?.photos.length ?? 0;

  /** Cancel clears the sip and goes Home; asks first once a spot is picked. */
  function cancel() {
    const leave = () => {
      resetForm();
      router.setParams({ placeId: undefined, drinkName: undefined, drinkType: undefined, eventId: undefined });
      router.navigate('/');
    };
    if (!place) return leave();
    showConfirm({
      title: 'Discard this sip?',
      message: "What you've filled in won't be saved.",
      confirmLabel: 'Discard',
      destructive: true,
      onConfirm: leave,
    });
  }

  const draftCard = myDraft && !sheet && opened !== myDraft && (
    <View style={[styles.card, { backgroundColor: theme.card }]}>
      <View style={styles.flex}>
        <ThemedText style={{ fontWeight: '600' }}>{myDraft.auto ? 'Waiting to post' : 'Draft'}</ThemedText>
        <ThemedText type="small" numberOfLines={1}>
          {myDraft.fields.drink_name} at {myDraft.place.name}
        </ThemedText>
      </View>
      <Pressable
        onPress={() => {
          setPlace(myDraft.place);
          setAtEvent(myDraft.eventId);
          setOpened(myDraft);
        }}
        accessibilityRole="button"
        hitSlop={8}>
        <ThemedText type="small" style={{ opacity: 1, fontWeight: '600' }}>
          Open
        </ThemedText>
      </Pressable>
      <Pressable onPress={() => setDraft(null)} accessibilityRole="button" hitSlop={8}>
        <ThemedText type="small" style={{ color: theme.error, opacity: 1 }}>
          Discard
        </ThemedText>
      </Pressable>
    </View>
  );

  // Cancel · Log a sip · Post (design p.31). Post shows once there's a form to post.
  const header = (post?: { submit: () => void; ready: boolean; busy: boolean }) => (
    <View style={styles.header}>
      <View style={styles.side}>
        <Pressable onPress={cancel} accessibilityRole="button" style={[styles.pill, { backgroundColor: theme.card }]}>
          <ThemedText type="small" style={{ opacity: 1, fontWeight: '600' }}>
            Cancel
          </ThemedText>
        </Pressable>
      </View>
      <ThemedText style={styles.headerTitle} accessibilityRole="header">
        Log a sip
      </ThemedText>
      <View style={[styles.side, styles.right]}>
        {post && (
          <Pressable
            onPress={post.submit}
            disabled={!post.ready}
            accessibilityRole="button"
            accessibilityLabel="Post sip"
            accessibilityState={{ disabled: !post.ready, busy: post.busy }}
            style={[styles.pill, { backgroundColor: theme.primary, opacity: post.ready || post.busy ? 1 : 0.4 }]}>
            {post.busy ? (
              <ActivityIndicator size="small" color={theme.onPrimary} />
            ) : (
              <ThemedText type="small" style={{ color: theme.onPrimary, opacity: 1, fontWeight: '600' }}>
                Post
              </ThemedText>
            )}
          </Pressable>
        )}
      </View>
    </View>
  );

  return (
    <ThemedView style={styles.flex}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.container, { paddingTop: insets.top + 8 }]} keyboardShouldPersistTaps="handled">
          {!place ? (
            <>
              {header()}
              {draftCard}
              <View style={styles.titleBlock}>
                <ThemedText style={styles.bigTitle}>Where did you sip?</ThemedText>
                <ThemedText type="small">Search cafes or pop-up vendors by name.</ThemedText>
              </View>
              <SpotPicker onPick={setPlace} />
            </>
          ) : (
            <SipForm
              key={`${formKey}-${drinkName ?? ''}-${opened ? 'draft' : ''}`}
              initial={opened?.fields}
              initialPhotos={opened?.photos}
              prefill={drinkName ? { drink_name: drinkName, drink_type: drinkType ?? null } : undefined}
              submitLabel="Post sip"
              menu={menu}
              header={header}
              onSubmit={(fields, photos) => {
                if (!place || !userId) return Promise.resolve('Pick a spot first.'); // a real check, not `place!`: the React Compiler can run that during render
                return post({ userId, place, eventId: atEvent, fields, photos, auto: true });
              }}>
              {draftCard}
              <View style={[styles.card, { backgroundColor: theme.card }]}>
                <View style={styles.flex}>
                  <ThemedText style={{ fontWeight: '600' }}>{place.name}</ThemedText>
                  {place.area && <ThemedText type="small">{place.area}</ThemedText>}
                  {place.fromGoogle && <GoogleAttribution />}
                </View>
                <Pressable onPress={() => setPlace(null)} accessibilityRole="button" accessibilityLabel="Change spot" hitSlop={8}>
                  <ThemedText type="small">Change</ThemedText>
                </Pressable>
              </View>

              {events.length > 0 && (
                <View style={styles.events}>
                  <ThemedText type="small">At an event?</ThemedText>
                  {events.map((e) => {
                    const on = atEvent === e.id;
                    return (
                      <Pressable
                        key={e.id}
                        onPress={() => setAtEvent(on ? null : e.id)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: on }}
                        style={[styles.card, { backgroundColor: on ? theme.primary : theme.card }]}>
                        <ThemedText style={{ flex: 1, fontWeight: '600', color: on ? theme.onPrimary : theme.text }}>{e.name}</ThemedText>
                        <ThemedText style={{ color: on ? theme.onPrimary : theme.text }}>{on ? '✓' : '+'}</ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </SipForm>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={sheet && !!myDraft} transparent animationType="slide" onRequestClose={() => setSheet(false)}>
        <View style={styles.scrim}>
          <View style={[styles.sheet, { backgroundColor: theme.card, paddingBottom: insets.bottom + 16 }]}>
            <View style={[styles.icon, { backgroundColor: theme.error + '22' }]}>
              <SymbolView name={{ ios: 'arrow.up.to.line', android: 'upload' }} size={22} tintColor={theme.error} />
            </View>
            <ThemedText style={styles.sheetTitle}>Couldn&apos;t post your sip</ThemedText>
            <ThemedText type="small" style={styles.center}>
              Your review{photoCount ? ` and ${photoCount} ${photoCount === 1 ? 'photo' : 'photos'}` : ''} {photoCount ? 'are' : 'is'} saved
              on this phone. We&apos;ll try again when you&apos;re back online.
            </ThemedText>
            <Pressable
              onPress={retryNow}
              disabled={retrying}
              accessibilityRole="button"
              style={[styles.button, { backgroundColor: theme.primary, opacity: retrying ? 0.6 : 1 }]}>
              <ThemedText style={{ color: theme.onPrimary, fontWeight: '600' }}>{retrying ? 'Trying…' : 'Retry now'}</ThemedText>
            </Pressable>
            <Pressable
              onPress={() => {
                if (myDraft) setDraft({ ...myDraft, auto: false });
                setSheet(false);
                resetForm();
              }}
              accessibilityRole="button"
              style={[styles.button, { backgroundColor: theme.paper }]}>
              <ThemedText style={{ fontWeight: '600' }}>Save as draft</ThemedText>
            </Pressable>
            <Pressable
              onPress={() => {
                setDraft(null);
                setSheet(false);
                resetForm();
              }}
              accessibilityRole="button"
              style={styles.link}>
              <ThemedText type="small" style={{ color: theme.error, opacity: 1, fontWeight: '600' }}>
                Discard sip
              </ThemedText>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 20, padding: 20, paddingBottom: 120 },
  events: { gap: 8 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14 },
  center: { textAlign: 'center' },
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.35)' },
  sheet: { margin: 10, borderRadius: 28, padding: 20, gap: 12, alignItems: 'stretch' },
  icon: { alignSelf: 'center', width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  sheetTitle: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 30, fontWeight: '700', textAlign: 'center' },
  button: { minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  link: { alignSelf: 'center', padding: 8 },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  side: { flex: 1, alignItems: 'flex-start' },
  right: { alignItems: 'flex-end' },
  pill: { minHeight: 36, minWidth: 64, paddingHorizontal: 16, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: fonts.serif, fontSize: 20, lineHeight: 26, fontWeight: '700' },
  titleBlock: { gap: 4 },
  bigTitle: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 34, fontWeight: '700' },
});
