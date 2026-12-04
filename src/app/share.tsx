import { router, useLocalSearchParams } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { PassportStamp } from '@/components/passport-stamp';
import { Pressable } from '@/components/pressable';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useProfile } from '@/hooks/use-profile';
import { KIND_LABEL, type EventKind } from '@/lib/events';
import { supabase } from '@/lib/supabase';
import { cityOf, loadVisits, stampsFrom, type Visit } from '@/lib/visits';
import { fonts, useTheme } from '@/theme';

const mono = Platform.select({ ios: 'Menlo', default: 'monospace' });
const shortDay = (day: string) =>
  new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });

type Action = 'story' | 'save' | 'copy' | 'more';
const ACTIONS: { action: Action; label: string; icon: SymbolViewProps['name'] }[] = [
  { action: 'story', label: 'Instagram Story', icon: { ios: 'plus.circle', android: 'add_circle' } },
  { action: 'save', label: 'Save image', icon: { ios: 'arrow.down.to.line', android: 'download' } },
  { action: 'copy', label: 'Copy', icon: { ios: 'doc.on.doc', android: 'content_copy' } },
  { action: 'more', label: 'More', icon: { ios: 'square.and.arrow.up', android: 'share' } },
];

type Params = {
  kind: 'stamp' | 'sticker' | 'passport' | 'recap';
  id?: string; // the place (stamp) or event (sticker)
  n?: string; // stamp number
  day?: string; // YYYY-MM-DD of the stamp or sticker
  month?: string; // YYYY-MM for the recap
};

/**
 * Share cards (design p.44–46): a stamp, an event sticker, your passport or a monthly receipt, drawn as a card,
 * turned into an image and handed to the share sheet (Instagram, Messages, Save Image...).
 */
// shortcut: Instagram Story saves the card and opens Instagram's story camera; posting it straight in needs a Meta app ID.
export default function ShareScreen() {
  const { kind, id, n, day, month } = useLocalSearchParams<Params>();
  const theme = useTheme();
  const { userId, profile } = useProfile();
  const card = useRef<ComponentRef<typeof View>>(null);
  const [place, setPlace] = useState<{ name: string | null; area: string | null } | null>(null);
  const [ev, setEv] = useState<{ name: string; kind: EventKind; starts_at: string; ends_at: string } | null>(null);
  const [visits, setVisits] = useState<Visit[] | null>(null);
  const [busy, setBusy] = useState<Action | null>(null);
  const [done, setDone] = useState<Action | null>(null); // shows "Saved" / "Copied" for a moment
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (kind === 'stamp' && id)
      supabase
        .from('places')
        .select('name, area')
        .eq('id', id)
        .single()
        .then(({ data }) => setPlace(data));
    if (kind === 'sticker' && id)
      supabase
        .from('events')
        .select('name, kind, starts_at, ends_at')
        .eq('id', id)
        .single()
        .then(({ data }) => setEv(data));
    if ((kind === 'passport' || kind === 'recap') && userId) loadVisits(userId).then((v) => setVisits(v.visits));
  }, [kind, id, userId]);

  async function run(action: Action) {
    if (busy) return;
    setBusy(action);
    setError(null);
    try {
      if (action === 'copy') {
        const base64 = await captureRef(card, { format: 'png', quality: 1, result: 'base64' });
        await Clipboard.setImageAsync(base64);
      } else {
        const uri = await captureRef(card, { format: 'png', quality: 1, result: 'tmpfile' });
        if (action === 'more') await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share from Bevvy' });
        else {
          const { granted } = await MediaLibrary.requestPermissionsAsync(true);
          if (!granted) throw new Error('Allow Bevvy to add photos in Settings to save the card.');
          await MediaLibrary.Asset.create(uri);
          // The card is now the newest photo, so it's first in Instagram's story picker.
          if (action === 'story')
            await Linking.openURL('instagram://story-camera').catch(() => setError("Saved to Photos. Instagram isn't installed."));
        }
      }
      if (action === 'save' || action === 'copy') {
        setDone(action);
        setTimeout(() => setDone(null), 1800);
      }
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(null);
  }

  const handle = profile?.username ? `@${profile.username}` : '';
  const ink = { color: theme.text };
  const caps = (text: string, style?: object) => <ThemedText style={[styles.caps, { fontFamily: mono }, ink, style]}>{text}</ThemedText>;
  const fact = (label: string, value: string | number) => (
    <View key={label} style={[styles.fact, { borderColor: theme.text + '33' }]}>
      {caps(label, styles.left)}
      <ThemedText style={[styles.factValue, { fontFamily: mono }, ink]} numberOfLines={1}>
        {value}
      </ThemedText>
    </View>
  );

  let title = 'Share';
  let body: ReactNode = <ActivityIndicator />;

  if (kind === 'stamp' && place) {
    title = 'Share stamp';
    body = (
      <>
        {caps('New stamp')}
        <PassportStamp name={place.name} area={place.area} day={day ?? ''} index={(Number(n) || 1) - 1} size={170} />
        <ThemedText style={[styles.name, ink]}>{place.name}</ThemedText>
        {place.area && <ThemedText style={[styles.sub, ink]}>{place.area}</ThemedText>}
        {caps(`Stamp no. ${Number(n) || 1}`)}
      </>
    );
  } else if (kind === 'sticker' && ev) {
    title = 'Share sticker';
    body = (
      <>
        {caps(KIND_LABEL[ev.kind])}
        <PassportStamp name={ev.name} area={KIND_LABEL[ev.kind]} day={day ?? ''} index={Number(n) || 1} size={170} />
        <ThemedText style={[styles.name, ink]}>Sticker collected!</ThemedText>
        <ThemedText style={[styles.sub, ink]}>{ev.name}</ThemedText>
        {caps(
          `Limited · ${shortDay(ev.starts_at.slice(0, 10))}${ev.starts_at.slice(0, 10) !== ev.ends_at.slice(0, 10) ? `–${shortDay(ev.ends_at.slice(0, 10))}` : ''} only`,
        )}
      </>
    );
  } else if (kind === 'passport' && visits) {
    title = 'Share passport';
    const stamps = stampsFrom(visits);
    const stickers = new Set(visits.flatMap((v) => (v.event ? [v.event.id] : []))).size;
    const cities = new Set(stamps.map((s) => cityOf(s.place.area)).filter(Boolean)).size;
    body = (
      <>
        {caps('Bevvy passport')}
        <ThemedText style={[styles.name, ink]}>{profile?.display_name || profile?.username}</ThemedText>
        <View style={styles.grid}>
          {stamps
            .slice(-6)
            .reverse()
            .map((s, i) => (
              <View key={s.place.id} style={styles.cell}>
                <PassportStamp name={s.place.name} area={s.place.area} day={s.first} index={stamps.length - 1 - i} size={84} />
              </View>
            ))}
        </View>
        <View style={styles.stats}>
          {[
            [stamps.length, 'Stamps'],
            [stickers, 'Stickers'],
            [cities, 'Cities'],
          ].map(([value, label]) => (
            <View key={label} style={styles.stat}>
              <ThemedText style={[styles.big, ink]}>{value}</ThemedText>
              {caps(String(label))}
            </View>
          ))}
        </View>
      </>
    );
  } else if (kind === 'recap' && visits) {
    const m = month ?? new Date().toISOString().slice(0, 7);
    const inMonth = visits.filter((v) => v.sipped_on.startsWith(m));
    const fresh = stampsFrom(visits).filter((s) => s.first.startsWith(m));
    const drinks = new Map<string, number>();
    for (const v of inMonth) drinks.set(v.drink_name, (drinks.get(v.drink_name) ?? 0) + 1);
    const top = [...drinks].sort((a, b) => b[1] - a[1]).slice(0, 3);
    const label = new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1, 1).toLocaleDateString(undefined, { month: 'long' });
    title = 'Share monthly receipt';
    body = (
      <>
        <ThemedText style={[styles.name, ink]}>{label}</ThemedText>
        {caps('Monthly receipt')}
        <View style={styles.receipt}>
          {fact('Sips logged', inMonth.length)}
          {fact('Cafes visited', new Set(inMonth.map((v) => v.place_id)).size)}
          {fact('New cafes', fresh.length)}
          {fresh.length > 0 && caps('New this month', styles.section)}
          {fresh.slice(0, 5).map((s) => fact(s.place.name ?? '', shortDay(s.first)))}
          {top.length > 0 && caps('Most logged', styles.section)}
          {top.map(([name, count]) => fact(name, `${count}x`))}
        </View>
      </>
    );
  }

  return (
    <ThemedView style={styles.flex}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <ThemedText style={styles.title}>{title}</ThemedText>
          <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={10}>
            <ThemedText style={{ color: theme.star, fontWeight: '600' }}>Done</ThemedText>
          </Pressable>
        </View>

        {/* collapsable={false} keeps this View real on Android so it can be captured. */}
        <View ref={card} collapsable={false} style={[styles.card, { backgroundColor: theme.paper, borderColor: theme.text + '22' }]}>
          <ThemedText style={[styles.logo, { color: theme.pink }]}>bevvy</ThemedText>
          <View style={styles.body}>{body}</View>
          {handle !== '' && caps(handle)}
        </View>

        {error && (
          <ThemedText type="small" style={{ color: theme.error, opacity: 1 }} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}
        <View style={styles.actions}>
          {ACTIONS.map((a) => (
            <Pressable
              key={a.action}
              onPress={() => run(a.action)}
              disabled={!!busy}
              accessibilityRole="button"
              accessibilityState={{ busy: busy === a.action }}
              style={styles.action}>
              <View style={[styles.actionIcon, { backgroundColor: a.action === 'story' ? theme.primary : theme.card }]}>
                {busy === a.action ? (
                  <ActivityIndicator color={a.action === 'story' ? theme.onPrimary : theme.text} />
                ) : (
                  <SymbolView
                    name={done === a.action ? { ios: 'checkmark', android: 'check' } : a.icon}
                    size={22}
                    tintColor={a.action === 'story' ? theme.onPrimary : theme.text}
                  />
                )}
              </View>
              <ThemedText type="small" style={styles.actionLabel}>
                {done === a.action ? (a.action === 'save' ? 'Saved' : 'Copied') : a.label}
              </ThemedText>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 16, padding: 20, paddingTop: 24, paddingBottom: 60 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 30, fontWeight: '700' },
  card: { borderRadius: 24, borderWidth: 1, padding: 22, gap: 14, alignItems: 'center' },
  logo: { fontFamily: fonts.serif, fontSize: 26, lineHeight: 32, fontWeight: '700', alignSelf: 'flex-start' },
  body: { alignSelf: 'stretch', alignItems: 'center', gap: 10, minHeight: 200, justifyContent: 'center' },
  caps: { fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', textAlign: 'center' },
  left: { textAlign: 'left', flexShrink: 1 },
  name: { fontFamily: fonts.serif, fontSize: 26, lineHeight: 32, fontWeight: '700', textAlign: 'center' },
  sub: { opacity: 0.7, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginVertical: 6 },
  cell: { width: 88, alignItems: 'center' },
  stats: { flexDirection: 'row', alignSelf: 'stretch', justifyContent: 'space-around' },
  stat: { alignItems: 'center' },
  big: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 36, fontWeight: '700' },
  receipt: { alignSelf: 'stretch' },
  section: { textAlign: 'left', marginTop: 14, marginBottom: 2 },
  fact: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  factValue: { fontWeight: '700', fontSize: 13 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  action: { flex: 1, alignItems: 'center', gap: 6 },
  actionIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { opacity: 1, textAlign: 'center' },
  center: { textAlign: 'center' },
});
