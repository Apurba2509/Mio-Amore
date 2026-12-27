/** The two of you, talking. */
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, type ScrollViewProps, StyleSheet, useWindowDimensions, View } from 'react-native';
import { KeyboardChatScrollView, type KeyboardChatScrollViewRef, KeyboardStickyView } from 'react-native-keyboard-controller';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { store, useDoc, useList, useLiveIs, useMe, useSession, useThem, useUploading, useWaiting } from '@/data';
import { newestOf } from '@/data/receipts';
import type { Day } from '@/data/types';
import { Composer } from '@/features/chat/Composer';
import { papers } from '@/features/chat/look';
import { type Holding, Menu } from '@/features/chat/Menu';
import { type Msg, type Row, rowsOf } from '@/features/chat/rows';
import { asMessage, useRolls } from '@/features/chat/develop';
import { onSent, reactTo, say } from '@/features/chat/send';
import { Slip, type SlipProps } from '@/features/chat/Slip';
import { Strung, whereabouts } from '@/features/chat/Strung';
import { hush, thenPlay } from '@/features/chat/voice-box';
import { Writing } from '@/features/chat/Writing';
import { feel } from '@/feel';
import { useArrived } from '@/lib/arrived';
import { relativeDay } from '@/lib/dates';
import { burst } from '@/paper/Burst';
import { Fibre, Ink, Keep, Press, rest, usePaper } from '@/paper/kit';
import { useAwake } from '@/scene/clock';

const PAGE = 90;
const FIRST = ['I was just thinking of you', 'What did you eat today?', 'Guess what'];

const DayMark = memo(function DayMark({ day }: { day: Day }) {
  const t = usePaper();
  return (
    <View style={s.day}>
      <View style={[s.dash, { backgroundColor: t.line }]} />
      <Ink kind="label" faint>
        {relativeDay(day)}
      </Ink>
      <View style={[s.dash, { backgroundColor: t.line }]} />
    </View>
  );
});

export default function Chat() {
  const { demo, status, uid = '' } = useSession();
  const t = usePaper();
  const inset = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const me = useMe();
  const them = useThem();
  const all = useList('msg');
  const rolls = useRolls();
  const reacts = useList('react');
  const wrapped = useList('gift');
  const theirSeen = useDoc('seen', them.uid && `seen:${them.uid}`)?.d;
  const unsent = useWaiting('msg');
  const uploading = useUploading();
  const writing = useLiveIs((l) => whereabouts(them, l).writing);
  const awake = useAwake();

  /* --------------------------------------------------------------- the page */
  const [many, setMany] = useState(PAGE);
  const rows = useMemo(() => rowsOf({
    msgs: [...all.slice(-many), ...rolls.filter((r) => r.by === uid && !store.get(r.id)).map(asMessage)], reacts, me: uid, theirs: theirSeen,
    // A photo has not arrived with its words. It is on its way until all of it is up, or it could get
    // lost with this phone. With the pretend couple nothing ever goes up.
    waits: ({ id, d }) => {
      const file = d.photo?.blob || d.voice?.blob;
      return !them.here || unsent.has(id) || (!!d.photo && !file) || (!demo && !!file && uploading.has(file));
    },
    get: (id) => store.get<'msg'>(id),
    opens: (id) => wrapped.find((g) => g.d.of === id)?.d.opens,
  }), [all, demo, many, reacts, rolls, theirSeen, them.here, uid, unsent, uploading, wrapped]);
  const list = useRef<FlashListRef<Row>>(null);
  const paper = useMemo(() => papers(me.look.dye, them.look.dye), [me.look.dye, them.look.dye]);

  /** Down to the newest. More than once, because a photo only knows how tall it is a moment later. */
  const settle = useCallback(() => {
    const later = [30, 220, 560].map((ms) => setTimeout(() => void list.current?.scrollToEnd({ animated: true }), ms));
    return () => later.forEach(clearTimeout);
  }, []);
  const atEnd = useRef(true);

  /* ------------------------------------------------------ what comes and goes */
  const [sent, setSent] = useState(0);
  const [came, setCame] = useState(0);
  useEffect(() => onSent((left) => {
    // What is kept for later does not run along the string yet.
    if (left) setSent((n) => n + 1);
    // Wherever I was reading, my own words bring me back down.
    settle();
  }), [settle]);
  const last = all[all.length - 1];
  const known = useRef(last?.id);
  useEffect(() => {
    if (!last || last.id === known.current) return;
    known.current = last.id;
    if (last.by !== uid && Date.now() - last.at < 60_000) {
      setCame((n) => n + 1);
      if (awake) feel.receive();
      if (atEnd.current) settle();
    }
  }, [awake, last, settle, uid]);
  // Reading is told once, and only while the page is really in front of me.
  const newest = useMemo(() => newestOf(all, them.uid), [all, them.uid]);
  useEffect(() => {
    if (!awake || !uid || newest <= (store.get<'seen'>(`seen:${uid}`)?.d.upTo ?? 0)) return;
    const f = setTimeout(() => store.put('seen', { upTo: newest, got: newest }, { id: `seen:${uid}` }), 350);
    return () => clearTimeout(f);
  }, [awake, newest, uid]);
  useEffect(() => {
    thenPlay((id) => {
      const i = all.findIndex((m) => m.id === id);
      const next = all[i + 1];
      return next?.d.voice && next.by === all[i].by ? { id: next.id, voice: next.d.voice } : undefined;
    });
  }, [all]);
  useEffect(() => hush, []);

  /* ------------------------------------------------------------- touching one */
  const [re, setRe] = useState<Msg>();
  const [holding, setHolding] = useState<Holding>();
  const base = useMemo(() => ({ me, them, mine: paper.mine, theirs: paper.theirs, width }), [me, paper, them, width]);
  const onHold = useCallback((row: SlipProps['row'], at: Holding['at']) => setHolding({ ...base, row, at }), [base]);
  const onLove = useCallback((row: SlipProps['row'], at: { x: number; y: number }) => {
    if (row.m.me) return;
    if (reactTo(row.id, 'heart')) {
      feel.kiss();
      burst({ kind: 'hearts', ...at, n: 6 });
    } else feel.tick();
  }, []);
  const answer = useCallback((row: SlipProps['row']) => !row.m.me && setRe(row.m), []);
  // Asked of the list as it is by then. If this function changed with every message, so would every slip on the page.
  const lying = useRef(rows);
  useEffect(() => {
    lying.current = rows;
  }, [rows]);
  const onQuote = useCallback((id: string) => {
    const i = lying.current.findIndex((r) => r.id === id);
    if (i >= 0) void list.current?.scrollToIndex({ index: i, animated: true, viewPosition: 0.35 });
  }, []);
  const render = useCallback(({ item }: { item: Row }) => (item.t === 'day' ? <DayMark day={item.day} /> : <Slip {...base} row={item} onHold={onHold} onLove={onLove} onAnswer={answer} onQuote={onQuote} />), [answer, base, onHold, onLove, onQuote]);

  /* ---------------------------------------------------------- how it moves */
  // As tall as the strip to write on is with one line in it.
  const [strip, setStrip] = useState(64 + Math.max(inset.bottom, 8));
  // A second line, or an answer being written: the strip grows, and what was said last moves up with it.
  useEffect(() => (atEnd.current ? settle() : undefined), [settle, strip]);
  // The list first draws with guessed heights and then moves everything into place. That is not for anybody to see.
  const placed = useSharedValue(0);
  const [low, setLow] = useState(true);
  const laid = useRef(false);
  /** Until then the page is new, and may still find out that it is taller than it thought. */
  const young = useRef(0);
  const onGrown = useCallback(() => {
    if (Date.now() < young.current && atEnd.current) void list.current?.scrollToEnd({ animated: false });
  }, []);
  const onPlaced = useCallback(() => {
    if (laid.current) return;
    laid.current = true;
    young.current = Date.now() + 1600;
    // For its first tenth of a second the list puts itself where it guessed the end to be. Then it
    // is our turn: only now is it known how tall the last ones are, photos above all.
    const down = () => {
      if (!atEnd.current) return;
      setLow(true);
      void list.current?.scrollToEnd({ animated: false });
    };
    setTimeout(() => {
      atEnd.current = true;
      down();
    }, 110);
    setTimeout(down, 320);
    placed.set(withDelay(130, withTiming(1, { duration: 140 })));
  }, [placed]);
  const listed = useAnimatedStyle(() => ({ opacity: placed.get() }));
  const arrived = useArrived();
  const empty = !rows.length;
  useEffect(() => {
    if (!arrived) return;
    // Whatever happens, nobody waits longer than this for their words. An empty page has nothing to put in place.
    const f = setTimeout(onPlaced, empty ? 0 : 700);
    return () => clearTimeout(f);
  }, [arrived, empty, onPlaced]);
  const under = useRef(inset.bottom);
  under.current = Math.max(inset.bottom, 8);
  const Scroll = useMemo(() => function ChatScroll({ ref, ...p }: ScrollViewProps & { ref?: React.Ref<KeyboardChatScrollViewRef> }) {
    return <KeyboardChatScrollView ref={ref} {...p} offset={under.current} keyboardLiftBehavior="always" />;
  }, []);

  // "Write back" on a notification leads here. The keyboard comes when the page lies still, and never over a lock.
  const { write } = useLocalSearchParams<{ write?: string }>();
  const [pen, setPen] = useState(0);
  useEffect(() => {
    if (!write || !awake || !arrived) return;
    const f = setTimeout(() => {
      setPen((n) => n + 1);
      router.setParams({ write: undefined });
    }, 420);
    return () => clearTimeout(f);
  }, [arrived, awake, write]);

  // The scrap with their pencil appears under the last message: make room for it.
  useEffect(() => (writing && atEnd.current ? settle() : undefined), [settle, writing]);

  if (status === 'boot') return <View style={[s.fill, { backgroundColor: t.ground }]} />;
  if (status === 'out') return <Redirect href="/" />;
  return (
    <View style={[s.fill, { backgroundColor: t.ground }]}>
      <StatusBar style={t.night ? 'light' : 'dark'} animated />
      <Fibre />
      <Strung them={them} sent={sent} came={came} />
      <View style={s.fill}>
        {/* The list is there from the beginning, also while it is empty. It has to hear the keyboard
            come up, or the very first words of two people would lie behind it. */}
        <Animated.View style={[s.fill, listed]}>
          {arrived ? <FlashList
            onLoad={onPlaced}
            onContentSizeChange={onGrown}
            ref={list}
            data={rows}
            renderItem={render}
            keyExtractor={(r) => r.id}
            getItemType={(r) => (r.t === 'day' ? 'day' : r.m.d.t)}
            renderScrollComponent={Scroll as never}
            // It starts at the newest. Following a new one is our own business (settle): the list itself
            // would jump by a guessed height first and correct itself in front of everybody.
            maintainVisibleContentPosition={{ startRenderingFromBottom: true }}
            onStartReached={() => many < all.length && setMany((n) => n + PAGE)}
            onStartReachedThreshold={0.6}
            onScroll={(e) => {
              const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
              const now = contentSize.height - contentOffset.y - layoutMeasurement.height < 260;
              atEnd.current = now;
              if (now !== low) setLow(now);
            }}
            scrollEventThrottle={64}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingTop: 34, paddingBottom: strip + 14 }}
            ListFooterComponent={<Writing on={writing} tone={paper.theirs} />}
          /> : null}
        </Animated.View>
        {empty ? (
          <View style={[s.empty, { paddingBottom: strip }]}>
            <Keep name="tins" size={210} />
            <Ink kind="h2" center>
              {them.here ? 'The string is tight. Say something.' : 'Nobody holds the other tin yet'}
            </Ink>
            {them.here ? (
              <View style={s.firsts}>
                {FIRST.map((f, i) => (
                  <Press key={f} label={`Send: ${f}`} tilt={(i - 1) * 0.8} onPress={() => say({ t: 'text', text: f })} style={[s.first, { backgroundColor: t[paper.mine].bg }, rest(t, 1)]}>
                    <Ink color={t[paper.mine].ink}>{f}</Ink>
                  </Press>
                ))}
              </View>
            ) : (
              <Ink soft center>
                Write anyway. It is all here when they come.
              </Ink>
            )}
          </View>
        ) : null}
        {low || empty ? null : (
          <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} style={[s.down, { bottom: strip + 14 }]}>
            <Pressable accessibilityRole="button" accessibilityLabel="To the newest" onPress={() => { feel.tick(); void list.current?.scrollToEnd({ animated: true }); }} style={[s.downIn, { backgroundColor: t.cream.bg }, rest(t, 2)]}>
              <Svg width={22} height={22}>
                <Path d="M11 3.4C11.3 8 10.8 13 11 17.6M4.6 11.8C7 13.8 9 15.8 11 18.4C13 15.8 15 13.6 17.4 11.6" stroke={t.cream.ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </Svg>
            </Pressable>
          </Animated.View>
        )}
      </View>
      <KeyboardStickyView offset={{ closed: 0, opened: Math.max(inset.bottom, 8) - 6 }} style={s.stick}>
        <Composer me={me} them={them} re={re} pen={pen} onRe={setRe} onHeight={setStrip} />
      </KeyboardStickyView>
      {holding ? <Menu holding={holding} onClose={() => setHolding(undefined)} onAnswer={answer} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  stick: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  day: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingTop: 24, paddingBottom: 6 },
  dash: { width: 26, height: 1.4 },
  empty: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36, gap: 10, pointerEvents: 'box-none' },
  firsts: { alignItems: 'center', gap: 12, marginTop: 12 },
  first: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 3 },
  down: { position: 'absolute', right: 16 },
  downIn: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 4, transform: [{ rotate: '-2deg' }] },
});
