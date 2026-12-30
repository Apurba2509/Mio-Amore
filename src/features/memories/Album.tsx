/** The album: what you want to keep, taped down page after page, and the bundle of letters. */
import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { memo, useCallback, useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useHome, useList, useSession, useThem, useToday } from '@/data';
import { Book } from '@/features/year/Book';
import { dayOf } from '@/lib/dates';
import { enter } from '@/lib/enter';
import { yearsToTell } from '@/lib/year';
import { Arrow } from '@/paper/Calendar';
import { DOCK_H } from '@/paper/Dock';
import { Fibre, Ink, Keep, Label, Press, Stitched, usePaper } from '@/paper/kit';
import { sheet } from '@/paper/Over';
import { UnderClock } from '@/paper/UnderClock';

import { Letters, WriteSheet } from './Letters';
import { type Leaf, leaves, type Memory, onThisDay, yearsAgo } from './months';
import { addMemory, openMemory } from './sheets';
import { Shot, Spread } from './Spread';

function Then({ m, today }: { m: Memory; today: string }) {
  const [p] = m.d.photos;
  return (
    <View style={s.then}>
      {p ? <Shot photo={p} width={128} tilt={-4} onPress={() => openMemory(m.id)} /> : null}
      <View style={s.thenWords}>
        <Ink kind="label" faint>
          {yearsAgo(m.d.day, today)}
        </Ink>
        <Ink kind="h2">{m.d.title ?? 'This day'}</Ink>
        {m.d.note ? (
          <Ink kind="hand" numberOfLines={3}>
            {m.d.note}
          </Ink>
        ) : null}
        <Stitched title="Look at it" onPress={() => openMemory(m.id)} />
      </View>
    </View>
  );
}

/** `mine`: nobody sits next to me. Then it is my album, with what I kept for myself, and a way back. */
export const Album = memo(function Album({ mine }: { mine?: boolean }) {
  const t = usePaper();
  const inset = useSafeAreaInsets();
  const them = useThem();
  const today = useToday();
  const all = useList('memory');
  const reacts = useList('react');
  const data = useMemo(() => leaves(all), [all]);
  const loved = useMemo(() => new Set(reacts.filter((r) => r.d.e).map((r) => r.d.on)), [reacts]);
  const then = useMemo(() => onThisDay(all, today)[0], [all, today]);
  const { couple } = useSession();
  const since = useHome()?.since ?? dayOf(couple?.at ?? Date.now());
  const years = useMemo(() => (mine || !couple ? [] : yearsToTell(since, today)), [couple, mine, since, today]);
  const render = useCallback(({ item }: { item: Leaf }) => {
    if (item.t === 'head') {
      return (
        <View style={[s.head, { paddingTop: inset.top + 14 }]}>
          {mine ? (
            <View style={s.back}>
              <Arrow to={-1} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
            </View>
          ) : null}
          <View style={s.top}>
            <Ink kind="hello">{mine ? 'My album' : 'Our album'}</Ink>
            {all.length && !mine ? <Stitched title="Tape something down" onPress={() => void addMemory()} /> : null}
          </View>
          <Letters mine={mine} />
          {years.length ? (
            <View>
              <Ink kind="h2" style={s.lead}>
                Your years
              </Ink>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.shelf}>
                {years.map((y, i) => (
                  <Press key={y} label={`The little book of ${y}`} tilt={(i % 3) * 1.6 - 1.6} onPress={() => enter(`/year?y=${y}`)}>
                    <Book year={y} w={92} />
                  </Press>
                ))}
              </ScrollView>
            </View>
          ) : null}
          {then ? <Then m={then} today={today} /> : null}
          {all.length || mine ? null : (
            <View style={s.empty}>
              <Keep name="camera" size={200} />
              <Ink kind="h2" center>
                The first page is empty
              </Ink>
              <Ink soft center>
                A blurry photo is enough. In a year you will be glad about it.
              </Ink>
              <Label title="Tape something down" onPress={() => void addMemory()} style={s.middle} />
              <Stitched title={`Or write ${them.name} a letter`} color={t.soft} onPress={() => sheet.open(<WriteSheet />)} style={s.middle} />
            </View>
          )}
        </View>
      );
    }
    if (item.t === 'month') {
      return (
        <View style={s.month}>
          <Ink kind="hello">{item.name}</Ink>
          <Ink kind="small" faint>
            {item.year}
          </Ink>
        </View>
      );
    }
    return (
      <View style={s.memory}>
        <Spread m={item.m} side={item.side} loved={loved.has(item.id)} onOpen={openMemory} />
      </View>
    );
  }, [all.length, inset.top, loved, mine, t.soft, them.name, then, today, years]);
  return (
    <View style={[s.fill, { backgroundColor: t.ground }]}>
      <StatusBar style={t.night ? 'light' : 'dark'} animated />
      <Fibre />
      <FlashList data={data} renderItem={render} keyExtractor={(l) => l.id} getItemType={(l) => (l.t === 'memory' ? `m${Math.min(3, l.m.d.photos.length)}` : l.t)} extraData={render} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: DOCK_H + inset.bottom + 40 }} />
      <UnderClock />
    </View>
  );
});
const s = StyleSheet.create({
  fill: { flex: 1 },
  head: { gap: 26 },
  back: { paddingHorizontal: 18, marginBottom: -16 },
  lead: { marginHorizontal: 22 },
  shelf: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 14, gap: 18 },
  top: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 22, flexWrap: 'wrap', columnGap: 16, rowGap: 8 },
  then: { flexDirection: 'row', alignItems: 'center', gap: 20, paddingHorizontal: 24 },
  thenWords: { flex: 1, gap: 4 },
  middle: { alignSelf: 'center' },
  empty: { alignItems: 'center', gap: 10, paddingHorizontal: 40, paddingTop: 8 },
  month: { flexDirection: 'row', alignItems: 'baseline', gap: 10, paddingHorizontal: 22, paddingTop: 34, paddingBottom: 4 },
  memory: { paddingHorizontal: 22, paddingVertical: 14, width: '100%', maxWidth: 664, alignSelf: 'center' },
});
