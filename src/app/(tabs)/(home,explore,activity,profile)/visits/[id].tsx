import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { Pressable } from '@/components/pressable';
import { BackHeader } from '@/components/back-header';
import { PassportStamp } from '@/components/passport-stamp';
import { drinkColor } from '@/components/sip-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { photoUrl } from '@/lib/photos';
import { KIND_LABEL } from '@/lib/events';
import { supabase } from '@/lib/supabase';
import { cityOf, loadVisits, nextMilestone, stampsFrom, type Visit } from '@/lib/visits';
import { fonts, useTheme } from '@/theme';

type Tab = 'history' | 'map' | 'passport';
const MANILA = { latitude: 14.5995, longitude: 120.9842, latitudeDelta: 0.2, longitudeDelta: 0.2 };
const mono = Platform.select({ ios: 'Menlo', default: 'monospace' });

const monthOf = (day: string) =>
  new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

// shortcut: no Receipts tab (needs receipt scan, plan step 26), no stamp detail sheet, no passport pages or sharing.
export default function VisitsScreen() {
  const { id, tab: startTab } = useLocalSearchParams<{ id: string; tab?: Tab }>();
  const theme = useTheme();
  const [tab, setTab] = useState<Tab>(startTab === 'passport' || startTab === 'map' ? startTab : 'history');
  const [visits, setVisits] = useState<Visit[] | null>(null);
  const [holder, setHolder] = useState('');
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      Promise.all([loadVisits(id), supabase.from('profiles').select('display_name, username').eq('id', id).single()]).then(
        ([v, p]) => {
          if (cancelled) return;
          setVisits(v.visits);
          setError(v.error);
          setHolder(p.data?.display_name || p.data?.username || '');
        },
      );
      return () => {
        cancelled = true;
      };
    }, [id]),
  );

  const stamps = stampsFrom(visits ?? []);
  // One sticker per event, dated by your first sip there (visits are newest first, so the last one wins).
  const stickers = new Map<string, { event: NonNullable<Visit['event']>; first: string }>();
  for (const v of visits ?? []) if (v.event) stickers.set(v.event.id, { event: v.event, first: v.sipped_on });

  const segment = (value: Tab, label: string) => (
    <Pressable
      key={value}
      onPress={() => setTab(value)}
      accessibilityRole="tab"
      accessibilityState={{ selected: tab === value }}
      style={[styles.chip, { backgroundColor: tab === value ? theme.primary : theme.card }]}>
      <ThemedText type="small" style={{ opacity: 1, color: tab === value ? theme.onPrimary : theme.text }}>
        {label}
      </ThemedText>
    </Pressable>
  );

  // History: newest first, one card per month.
  const months: [string, Visit[]][] = [];
  for (const v of visits ?? []) {
    const m = monthOf(v.sipped_on);
    if (months.at(-1)?.[0] !== m) months.push([m, []]);
    months.at(-1)![1].push(v);
  }

  const cities = [...new Set(stamps.map((s) => cityOf(s.place.area)).filter(Boolean))];
  const most = stamps.reduce<(typeof stamps)[number] | null>((best, s) => (!best || s.count > best.count ? s : best), null);
  const pinned = stamps.filter((s) => s.place.lat != null && s.place.lng != null);

  const fact = (label: string, value: string) => (
    <View key={label} style={[styles.fact, { borderColor: theme.text + '22' }]}>
      <ThemedText>{label}</ThemedText>
      <ThemedText style={[styles.factValue, { fontFamily: mono }]} numberOfLines={1}>
        {value}
      </ThemedText>
    </View>
  );

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="Visits" />
      <View style={styles.tabs} accessibilityRole="tablist">
        {segment('history', 'History')}
        {segment('map', 'Map')}
        {segment('passport', 'Passport')}
      </View>
      {error && <ThemedText style={[styles.pad, { color: theme.error }]}>{error}</ThemedText>}

      {tab === 'map' ? (
        <MapView style={styles.flex} initialRegion={MANILA}>
          {pinned.map((s) => (
            <Marker
              key={s.place.id}
              coordinate={{ latitude: s.place.lat as number, longitude: s.place.lng as number }}
              title={s.place.name ?? undefined}
              description={`${s.count} ${s.count === 1 ? 'visit' : 'visits'}`}
              pinColor={theme.pink}
              onCalloutPress={() => router.push({ pathname: '/cafe/[id]', params: { id: s.place.id } })}
            />
          ))}
        </MapView>
      ) : (
        <ScrollView contentContainerStyle={styles.container}>
          {visits?.length === 0 && <ThemedText type="small">No visits yet. Log a sip to start your passport.</ThemedText>}

          {tab === 'history' &&
            months.map(([month, list]) => (
              <View key={month} style={styles.gap}>
                <ThemedText style={styles.heading}>{month}</ThemedText>
                <View style={[styles.card, { backgroundColor: theme.card }]}>
                  {list.map((v) => (
                    <Pressable
                      key={v.id}
                      onPress={() => router.push({ pathname: '/sip/[id]', params: { id: v.id } })}
                      accessibilityRole="button"
                      style={styles.row}>
                      <View style={[styles.thumb, { backgroundColor: drinkColor(theme, v.drink_type) }]}>
                        {v.sip_photos[0] && <Image source={{ uri: photoUrl(v.sip_photos[0].path) }} style={StyleSheet.absoluteFill} contentFit="cover" />}
                      </View>
                      <View style={styles.flex}>
                        <ThemedText style={{ fontWeight: '600' }} numberOfLines={1}>
                          {v.drink_name}
                        </ThemedText>
                        <ThemedText type="small" numberOfLines={1}>
                          {v.places?.name} · {v.sipped_on}
                        </ThemedText>
                      </View>
                      <ThemedText type="small" style={{ color: theme.star, opacity: 1, fontWeight: '600' }}>
                        ★ {Number(v.taste)}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}

          {tab === 'passport' && visits && visits.length > 0 && (
            <>
              <View style={[styles.passport, { backgroundColor: theme.paper, borderColor: theme.text + '22' }]}>
                <ThemedText type="small" style={[styles.caps, { fontFamily: mono }]}>
                  Holder
                </ThemedText>
                <ThemedText type="title" style={styles.center}>
                  {holder}
                </ThemedText>
                {fact('Stamps', String(stamps.length))}
                {fact('Cities', cities.slice(0, 3).join(', ') + (cities.length > 3 ? ` +${cities.length - 3}` : '') || '–')}
                {stamps[0] && fact('First stamp', `${stamps[0].place.name} · ${stamps[0].first}`)}
                {most && fact('Most stamped', `${most.place.name} · ${most.count}x`)}
                {fact('Next milestone', `${nextMilestone(stamps.length)} stamps`)}
              </View>

              <ThemedText style={styles.heading}>Your stamps</ThemedText>
              <View style={styles.stamps}>
                {stamps.map((s, i) => (
                  <Pressable
                    key={s.place.id}
                    onPress={() => router.push({ pathname: '/cafe/[id]', params: { id: s.place.id } })}
                    accessibilityRole="button"
                    style={styles.stampCell}>
                    <PassportStamp name={s.place.name} area={s.place.area} day={s.first} index={i} />
                  </Pressable>
                ))}
              </View>

              {stickers.size > 0 && (
                <>
                  <ThemedText style={styles.heading}>Event stickers</ThemedText>
                  <View style={styles.stamps}>
                    {[...stickers.values()].reverse().map((st, i) => (
                      <Pressable
                        key={st.event.id}
                        onPress={() => router.push({ pathname: '/event/[id]', params: { id: st.event.id } })}
                        accessibilityRole="button"
                        style={styles.stampCell}>
                        <PassportStamp name={st.event.name} area={KIND_LABEL[st.event.kind]} day={st.first} index={i + 1} />
                      </Pressable>
                    ))}
                  </View>
                </>
              )}
            </>
          )}
        </ScrollView>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: 20 },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingBottom: 12 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 18 },
  container: { gap: 14, padding: 20, paddingTop: 4, paddingBottom: 60 },
  gap: { gap: 8 },
  heading: { fontFamily: fonts.serif, fontSize: 22, fontWeight: '600' },
  card: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  thumb: { width: 48, height: 48, borderRadius: 12, overflow: 'hidden' },
  passport: { borderWidth: 1, borderRadius: 20, padding: 18, gap: 2 },
  caps: { textAlign: 'center', letterSpacing: 2, textTransform: 'uppercase', fontSize: 11 },
  center: { textAlign: 'center', marginBottom: 8 },
  fact: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
  factValue: { flexShrink: 1, fontWeight: '700', fontSize: 13, textAlign: 'right' },
  stamps: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 18 },
  stampCell: { width: '31%', alignItems: 'center' },
});
