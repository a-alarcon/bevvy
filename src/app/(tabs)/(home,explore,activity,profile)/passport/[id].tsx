import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/back-header';
import { Pressable } from '@/components/pressable';
import { PAGE_SIZE, StampGrid, type PassportItem } from '@/components/stamp-grid';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { supabase } from '@/lib/supabase';
import { cityOf, loadVisits, nextMilestone, stampsFrom, stickersFrom, type Visit } from '@/lib/visits';
import { fonts, useTheme } from '@/theme';

const mono = Platform.select({ ios: 'Menlo', default: 'monospace' });
const COVER = '#4A1E19'; // passport leather, the same in light and dark mode
const short = (day: string) =>
  new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });

type Page = { kind: 'holder' } | { kind: 'stamps' | 'stickers'; n: number; items: PassportItem[]; offset: number };

/** The passport booklet (design p.67–72): a cover, then Prev/Next through the holder page, stamp pages and sticker pages. */
// shortcut: no page-turn animation (pages fade) and no passport number; the design's "N° 000128" needs a sequence.
export default function PassportScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [visits, setVisits] = useState<Visit[] | null>(null);
  const [holder, setHolder] = useState('');
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [width, setWidth] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      Promise.all([loadVisits(id), supabase.from('profiles').select('display_name, username').eq('id', id).single()]).then(([v, p]) => {
        if (cancelled) return;
        setVisits(v.visits);
        setHolder(p.data?.display_name || p.data?.username || '');
      });
      return () => {
        cancelled = true;
      };
    }, [id]),
  );

  const stamps = stampsFrom(visits ?? []);
  const stickers = stickersFrom(visits ?? []);
  const cities = [...new Set(stamps.map((s) => cityOf(s.place.area)).filter(Boolean))];
  const most = stamps.reduce<(typeof stamps)[number] | null>((best, s) => (!best || s.count > best.count ? s : best), null);

  const pages: Page[] = [{ kind: 'holder' }];
  const stampItems: PassportItem[] = stamps.map((stamp) => ({ stamp }));
  for (let i = 0; i === 0 || i < stampItems.length; i += PAGE_SIZE)
    pages.push({ kind: 'stamps', n: i / PAGE_SIZE + 1, items: stampItems.slice(i, i + PAGE_SIZE), offset: i });
  const stickerItems: PassportItem[] = stickers.map((sticker) => ({ sticker }));
  for (let i = 0; i < stickerItems.length; i += PAGE_SIZE)
    pages.push({ kind: 'stickers', n: i / PAGE_SIZE + 1, items: stickerItems.slice(i, i + PAGE_SIZE), offset: i });
  const page = pages[Math.min(index, pages.length - 1)];

  const fact = (label: string, value: string) => (
    <View key={label} style={[styles.fact, { borderColor: theme.text + '22' }]}>
      <ThemedText>{label}</ThemedText>
      <ThemedText style={[styles.factValue, { fontFamily: mono }]} numberOfLines={1}>
        {value}
      </ThemedText>
    </View>
  );
  const caps = (text: string) => (
    <ThemedText type="small" style={[styles.caps, { fontFamily: mono }]}>
      {text}
    </ThemedText>
  );

  if (!open) {
    return (
      <ThemedView style={styles.flex}>
        <BackHeader title="Passport" />
        <View style={[styles.coverWrap, { paddingBottom: insets.bottom + 24 }]}>
          <View style={[styles.cover, { backgroundColor: COVER }]}>
            <View style={styles.spine} />
            <ThemedText style={[styles.coverCaps, { fontFamily: mono, color: theme.pink }]}>Passport</ThemedText>
            <ThemedText style={[styles.coverLogo, { color: theme.pink }]}>bevvy</ThemedText>
            <View style={[styles.seal, { borderColor: theme.pink }]}>
              <View style={[styles.sealInner, { borderColor: theme.pink }]}>
                <SymbolView name={{ ios: 'cup.and.saucer', android: 'local_cafe' }} size={34} tintColor={theme.pink} />
              </View>
            </View>
            <View style={styles.coverFoot}>
              <ThemedText style={[styles.coverCaps, { fontFamily: mono, color: theme.pink }]}>{holder}</ThemedText>
              <ThemedText style={[styles.coverSmall, { fontFamily: mono, color: theme.pink }]}>
                {stamps.length} {stamps.length === 1 ? 'stamp' : 'stamps'} · {stickers.length} {stickers.length === 1 ? 'sticker' : 'stickers'}
              </ThemedText>
            </View>
          </View>
          <Pressable
            onPress={() => setOpen(true)}
            disabled={!visits}
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: theme.primary }]}>
            <ThemedText style={{ fontWeight: '600', color: theme.onPrimary }}>Open passport</ThemedText>
          </Pressable>
        </View>
      </ThemedView>
    );
  }

  const nav = (label: string, to: number, enabled: boolean) => (
    <Pressable onPress={() => setIndex(to)} disabled={!enabled} accessibilityRole="button" hitSlop={10} style={{ opacity: enabled ? 1 : 0.3 }}>
      <ThemedText type="small" style={{ color: theme.star, opacity: 1, fontWeight: '600' }}>
        {label}
      </ThemedText>
    </Pressable>
  );
  const at = pages.indexOf(page);

  return (
    <ThemedView style={styles.flex}>
      <BackHeader title="Passport" />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}>
        <View style={styles.nav}>
          {nav('‹ Prev', at - 1, at > 0)}
          {caps(`Page ${at + 1} / ${pages.length}`)}
          {nav('Next ›', at + 1, at < pages.length - 1)}
        </View>

        <Animated.View key={at} entering={FadeIn.duration(220)} style={[styles.booklet, { backgroundColor: theme.paper, borderColor: theme.text + '18' }]}>
          <View style={[styles.inner, { borderColor: theme.text + '14' }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width - 24)}>
            {page.kind === 'holder' ? (
              <>
                {caps('Holder')}
                <ThemedText style={styles.holder}>{holder}</ThemedText>
                {stamps[0] && caps(`Issued ${new Date(stamps[0].first).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}`)}
                <View style={styles.facts}>
                  {fact('Stamps', String(stamps.length))}
                  {fact('Pop-up stickers', String(stickers.length))}
                  {fact('Cities', cities.slice(0, 3).join(', ') + (cities.length > 3 ? ` +${cities.length - 3}` : '') || '–')}
                  {stamps[0] && fact('First stamp', `${stamps[0].place.name} · ${short(stamps[0].first)}`)}
                  {most && fact('Most stamped', `${most.place.name} · ${most.count}x`)}
                  {fact('Next milestone', `${nextMilestone(stamps.length)} stamps`)}
                </View>
              </>
            ) : (
              <>
                {caps(page.kind === 'stamps' ? `Stamps · ${page.n}` : 'Pop-up stickers')}
                {page.kind === 'stamps' && page.items.length === 0 && (
                  <View style={styles.emptyNote}>
                    <ThemedText style={{ fontWeight: '700' }}>Your first stamp awaits</ThemedText>
                    <ThemedText type="small">Log a sip at any cafe to collect its stamp.</ThemedText>
                  </View>
                )}
                {width > 0 && <StampGrid items={page.items} width={width} offset={page.offset} />}
                {page.kind === 'stickers' && (
                  <ThemedText type="small" style={styles.center}>
                    Pop-ups give limited stickers. Visit one to collect it.
                  </ThemedText>
                )}
              </>
            )}
          </View>
        </Animated.View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 12, padding: 20, paddingTop: 4 },
  coverWrap: { flex: 1, padding: 24, gap: 24, justifyContent: 'center' },
  cover: {
    aspectRatio: 0.72,
    borderRadius: 18,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 28,
    paddingHorizontal: 20,
    boxShadow: '0 14px 28px rgba(58, 22, 18, 0.35)',
  },
  spine: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 8, backgroundColor: 'rgba(0, 0, 0, 0.25)', borderTopLeftRadius: 6, borderBottomLeftRadius: 6 },
  coverCaps: { fontSize: 12, letterSpacing: 3, textTransform: 'uppercase', textAlign: 'center' },
  coverLogo: { fontFamily: fonts.serif, fontSize: 64, lineHeight: 76, fontWeight: '700' },
  seal: { width: 110, height: 110, borderRadius: 55, borderWidth: 1.5, padding: 8 },
  sealInner: { flex: 1, borderRadius: 50, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  coverFoot: { alignItems: 'center', gap: 4 },
  coverSmall: { fontSize: 10, letterSpacing: 2, textTransform: 'uppercase', opacity: 0.8 },
  button: { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  booklet: { borderWidth: 1, borderRadius: 24, padding: 6, boxShadow: '0 6px 18px rgba(58, 22, 18, 0.12)' },
  inner: { borderWidth: 1, borderRadius: 18, padding: 12, gap: 10, alignItems: 'center' },
  caps: { letterSpacing: 2, textTransform: 'uppercase', fontSize: 11, textAlign: 'center' },
  holder: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 34, fontWeight: '700', textAlign: 'center' },
  facts: { alignSelf: 'stretch', marginTop: 6 },
  fact: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderStyle: 'dashed' },
  factValue: { flexShrink: 1, fontWeight: '700', fontSize: 13, textAlign: 'right' },
  emptyNote: { alignItems: 'center', gap: 4, paddingVertical: 8 },
  center: { textAlign: 'center' },
});
