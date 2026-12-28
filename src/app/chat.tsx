/** The two of you, talking. */
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { Redirect, router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { KeyboardStickyView, useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { store, useDoc, useList, useLiveIs, useMe, useSession, useThem, useUploading, useWaiting } from '@/data';
import { newestOf, saidAt } from '@/data/receipts';
import type { Day } from '@/data/types';
import { Composer } from '@/features/chat/Composer';
import { wasBorn } from '@/features/chat/fresh';
import '@/features/chat/guess';
import { useHeld } from '@/features/chat/Held';
import { papers } from '@/features/chat/look';
import { type Holding, Menu } from '@/features/chat/Menu';
import { kindOf, type Msg, type Row, rowsOf } from '@/features/chat/rows';
import { asMessage, useRolls } from '@/features/chat/develop';
import { onSent, reactTo, say } from '@/features/chat/send';
import { Slip, type SlipProps } from '@/features/chat/Slip';
import { Strung, whereabouts } from '@/features/chat/Strung';
import { hush, thenPlay } from '@/features/chat/voice-box';
import { warm } from '@/features/chat/warm';
import { Writing } from '@/features/chat/Writing';
import { feel } from '@/feel';
import { useArrived } from '@/lib/arrived';
import { relativeDay } from '@/lib/dates';
import { burst } from '@/paper/Burst';
import { Fibre, Ink, Keep, Press, rest, usePaper } from '@/paper/kit';
import { useAwake } from '@/scene/clock';

/** So many messages lie on the page at first, and so many more come each time somebody gets near the oldest. Only a few of them are ever drawn. */
const PAGE = 800;
/** So far beyond the edges slips are drawn already: at first, so that the chat opens at once, and later, so that nobody who scrolls fast overtakes them. */
const AHEAD = [250, 420];
/** Between the last message and the strip, besides the room that every last one of a few has below it. */
const AIR = 5;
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

/** One page for every couple. The chat that got ready for the pretend partner never opens for a real one, nor one for somebody who has gone. */
export default function Page() {
  const { couple } = useSession();
  return <Chat key={couple?.id ?? 'nobody'} />;
}

function Chat() {
  const { demo, status, uid = '' } = useSession();
  const t = usePaper();
  const inset = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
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
  // The oldest message on the page, by its time. New ones are added below, and none ever falls out above:
  // everything would move up by as much as that one was tall.
  const [since, setSince] = useState(() => store.list('msg').at(-PAGE)?.at ?? 0);
  const earlier = useCallback(() => setSince((was) => {
    const msgs = store.list('msg');
    const i = msgs.findIndex((m) => m.at >= was);
    return i > 0 ? msgs[Math.max(0, i - PAGE)].at : was;
  }), []);
  const rows = useMemo(() => rowsOf({
    msgs: [...(since ? all.filter((m) => m.at >= since) : all), ...rolls.filter((r) => r.by === uid && !store.get(r.id)).map(asMessage)], reacts, me: uid, theirs: theirSeen,
    // A photo has not arrived with its words. It is on its way until all of it is up, or it could get
    // lost with this phone. With the pretend couple nothing ever goes up.
    waits: ({ id, d }) => {
      const file = d.photo?.blob || d.voice?.blob;
      return !them.here || unsent.has(id) || (!!d.photo && !file) || (!demo && !!file && uploading.has(file));
    },
    get: (id) => store.get<'msg'>(id),
    opens: (id) => wrapped.find((g) => g.d.of === id)?.d.opens,
  }), [all, demo, reacts, rolls, since, theirSeen, them.here, uid, unsent, uploading, wrapped]);
  const list = useRef<FlashListRef<Row>>(null);
  const sort = useMemo(() => {
    const sheet = { wide: width, scale: fontScale };
    return (r: Row) => kindOf(r, sheet);
  }, [fontScale, width]);
  const paper = useMemo(() => papers(me.look.dye, them.look.dye), [me.look.dye, them.look.dye]);

  const foot = Math.max(inset.bottom, 8);
  const sunk = foot - 6;
  const [low, setLow] = useState(true);
  const [stuck, setStuck] = useState(true);
  // When this page moves is decided in there, and nowhere else.
  const held = useHeld({ room: 64 + foot + AIR, sunk, onLow: setLow, onStuck: setStuck });
  // Whatever is about to change on it, it goes along softly.
  useLayoutEffect(() => held.expect(), [held, rows]);
  useEffect(() => {
    if (awake) held.hold();
  }, [awake, held]);
  const near = useRef({ low, stuck });
  useEffect(() => {
    near.current = { low, stuck };
  }, [low, stuck]);
  /** To the newest, from wherever I was reading. */
  const toEnd = useCallback(() => {
    if (near.current.low) return held.down();
    // From far away the list first has to lay out what lies there. It knows how.
    held.leave();
    list.current?.scrollToEnd({ animated: true });
    setTimeout(held.down, 420);
  }, [held]);

  /* ------------------------------------------------------ what comes and goes */
  const [sent, setSent] = useState(0);
  const [came, setCame] = useState(0);
  useEffect(() => onSent((left) => {
    // What is kept for later does not run along the string yet.
    if (left) setSent((n) => n + 1);
    // Wherever I was reading, my own words bring me back down.
    toEnd();
  }), [toEnd]);
  const newest = useMemo(() => newestOf(all, them.uid), [all, them.uid]);
  const known = useRef(newest);
  /** Came while I was reading further up. Nobody is dragged down for it, but it is good to know. */
  const [news, setNews] = useState(0);
  if (stuck && news) setNews(0);
  useEffect(() => {
    const before = known.current;
    if (newest <= before) return;
    known.current = newest;
    setCame((n) => n + 1);
    if (awake) feel.receive();
    if (!near.current.stuck) setNews((n) => n + all.filter((m) => m.by === them.uid && !m.me && saidAt(m) > before).length);
  }, [all, awake, newest, them.uid]);
  // Reading is told once, and only while the page is really in front of me.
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
  // One that only gets ready in the background is not open yet.
  const front = useIsFocused();
  const opened = useRef(false);
  useEffect(() => {
    warm.up = true;
    if (!front || opened.current) return;
    opened.current = true;
    warm.open++;
  }, [front]);
  useEffect(() => () => {
    if (opened.current) warm.open--;
  }, []);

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
    if (i < 0) return;
    held.leave();
    void list.current?.scrollToIndex({ index: i, animated: true, viewPosition: 0.35 });
    setTimeout(held.look, 900);
  }, [held]);
  const render = useCallback(({ item }: { item: Row }) => (item.t === 'day' ? <DayMark day={item.day} /> : <Slip key={wasBorn(item.id) ? item.id : 'old'} {...base} row={item} onHold={onHold} onLove={onLove} onAnswer={answer} onQuote={onQuote} />), [answer, base, onHold, onLove, onQuote]);

  /* ---------------------------------------------------------- how it moves */
  const onStrip = useCallback((h: number) => held.cover(h + AIR), [held]);
  // The list first draws with guessed heights and then moves everything into place. That is not for anybody to see.
  const placed = useSharedValue(0);
  const laid = useRef(false);
  const [ahead, setAhead] = useState(AHEAD[0]);
  const onPlaced = useCallback(() => {
    if (laid.current) return;
    laid.current = true;
    // For its first tenth of a second the list puts itself where it guessed the end to be. Then it
    // is our turn: only now is it known how tall the last ones are, photos above all.
    setTimeout(held.begin, 110);
    setTimeout(() => requestIdleCallback(() => setAhead(AHEAD[1])), 1400);
    placed.set(withDelay(130, withTiming(1, { duration: 140 })));
  }, [held, placed]);
  const listed = useAnimatedStyle(() => ({ opacity: placed.get() }));
  // With nothing on it yet, the page is only what can be seen above the keyboard. Whoever is writing needs no suggestions.
  const keys = useReanimatedKeyboardAnimation();
  const raised = useAnimatedStyle(() => ({ transform: [{ translateY: keys.height.get() * 0.17 }, { scale: 1 - 0.1 * keys.progress.get() }] }));
  const without = useAnimatedStyle(() => ({ opacity: 1 - keys.progress.get() }));
  const arrived = useArrived();
  const empty = !rows.length;
  useEffect(() => {
    if (!arrived) return;
    // Whatever happens, nobody waits longer than this for their words. An empty page has nothing to put in place.
    const f = setTimeout(onPlaced, empty ? 0 : 700);
    return () => clearTimeout(f);
  }, [arrived, empty, onPlaced]);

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
            ref={list}
            data={rows}
            renderItem={render}
            keyExtractor={(r) => r.id}
            getItemType={sort}
            renderScrollComponent={held.Scroll as never}
            // It starts at the newest. Following a new one is our own business (Held): the list itself
            // would jump by a guessed height first and correct itself in front of everybody.
            maintainVisibleContentPosition={{ startRenderingFromBottom: true }}
            drawDistance={ahead}
            onStartReached={earlier}
            onStartReachedThreshold={3}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={s.list}
          /> : null}
        </Animated.View>
        {empty ? (
          <Animated.View style={[s.empty, { paddingBottom: 64 + foot }, raised]}>
            <Keep name="tins" size={210} />
            <Ink kind="h2" center>
              {them.here ? 'The string is tight. Say something.' : 'Nobody holds the other tin yet'}
            </Ink>
            {them.here ? (
              <Animated.View style={[s.firsts, without]}>
                {FIRST.map((f, i) => (
                  <Press key={f} label={`Send: ${f}`} tilt={(i - 1) * 0.8} onPress={() => say({ t: 'text', text: f })} style={[s.first, { backgroundColor: t[paper.mine].bg }, rest(t, 1)]}>
                    <Ink color={t[paper.mine].ink}>{f}</Ink>
                  </Press>
                ))}
              </Animated.View>
            ) : (
              <Ink soft center>
                Write anyway. It is all here when they come.
              </Ink>
            )}
          </Animated.View>
        ) : null}
      </View>
      <KeyboardStickyView offset={{ closed: 0, opened: sunk }} style={s.stick}>
        {/* What stands on the strip goes wherever the strip goes, also on top of the keyboard. */}
        <View style={s.over}>
          <Writing on={writing} tone={paper.theirs} />
          {(low && !news) || empty ? null : (
            <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} style={s.down}>
              <Pressable accessibilityRole="button" accessibilityLabel={news ? `To the newest, ${news} new` : 'To the newest'} hitSlop={8} onPress={() => { feel.tick(); toEnd(); }} style={[s.downIn, { backgroundColor: t.cream.bg }, rest(t, 2)]}>
                <Svg width={22} height={22}>
                  <Path d="M11 3.4C11.3 8 10.8 13 11 17.6M4.6 11.8C7 13.8 9 15.8 11 18.4C13 15.8 15 13.6 17.4 11.6" stroke={t.cream.ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                </Svg>
              </Pressable>
              {news ? (
                <View style={[s.news, { backgroundColor: t.cherry }]}>
                  <Ink kind="tiny" color={t.onCherry}>
                    {news > 9 ? '9+' : news}
                  </Ink>
                </View>
              ) : null}
            </Animated.View>
          )}
        </View>
        <Composer me={me} them={them} re={re} pen={pen} onRe={setRe} onHeight={onStrip} />
      </KeyboardStickyView>
      {holding ? <Menu holding={holding} onClose={() => setHolding(undefined)} onAnswer={answer} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  stick: { position: 'absolute', left: 0, right: 0, bottom: 0, pointerEvents: 'box-none' },
  list: { paddingTop: 34 },
  over: { height: 64, pointerEvents: 'box-none' },
  day: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingTop: 15, paddingBottom: 15 },
  dash: { width: 26, height: 1.4 },
  empty: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36, gap: 10, pointerEvents: 'box-none' },
  firsts: { alignItems: 'center', gap: 12, marginTop: 12 },
  first: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 3 },
  down: { position: 'absolute', right: 16, bottom: 14 },
  news: { position: 'absolute', right: -7, top: -8, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, pointerEvents: 'none' },
  downIn: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 4, transform: [{ rotate: '-2deg' }] },
});
