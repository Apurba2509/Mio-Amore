/**
 * What shall we do? A pile of cards, the same one for both of you. Each goes through it alone: to the
 * right is yes, to the left is not now. What only one of you wants is told to nobody. What both of you
 * want is pegged on the line with the wishes.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { both, type Idea, IDEAS, pile } from '@/content/ideas';
import { kv, store, useList, useSession, useThem } from '@/data';
import type { DocMap } from '@/data/types';
import { buzz, feel } from '@/feel';
import { shuffled } from '@/games/rules';
import { burst } from '@/paper/Burst';
import { Fibre, Ink, Label, rest, Stitched, usePaper } from '@/paper/kit';
import { slip } from '@/paper/Over';
import type { CardName } from '@/paper/theme';
import { SPRING } from '@/theme';

import { openWish } from './Wishes';

type Said = DocMap['deck'];
const NOTHING: Said = { yes: [], no: [] };
const TONES: CardName[] = ['butter', 'marina', 'blush', 'sage', 'cream'];
const HIGH = 176;
/** The couple decides how the pile is shuffled, so both of you hold the same one. */
const seedOf = (id: string) => [...id].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) | 0, 7) >>> 0;

function Card({ i, tone, depth, w, onSaid, hurry }: { i: number; tone: CardName; /** 0 lies on top. */ depth: number; w: number; onSaid: (i: number, yes: boolean) => void; /** One of the buttons was pressed. */ hurry?: 'yes' | 'no' }) {
  const t = usePaper();
  const c = t[tone];
  const idea: Idea = IDEAS[i];
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const d = useSharedValue(depth);
  useEffect(() => {
    d.set(withSpring(depth, SPRING.bouncy));
  }, [d, depth]);
  const gone = useCallback((yes: boolean) => onSaid(i, yes), [i, onSaid]);
  const fly = useCallback((yes: boolean) => {
    x.set(withTiming((yes ? 1 : -1) * w * 1.35, { duration: 260 }, (ok) => {
      'worklet';
      if (ok) scheduleOnRN(gone, yes);
    }));
  }, [gone, w, x]);
  useEffect(() => {
    if (depth === 0 && hurry) fly(hurry === 'yes');
  }, [depth, fly, hurry]);
  const drag = usePanGesture({
    enabled: depth === 0,
    // Up and down belongs to the page.
    activeOffsetX: [-12, 12],
    failOffsetY: [-16, 16],
    onUpdate: (e) => {
      'worklet';
      if ((Math.abs(e.translationX) > w * 0.27) !== (Math.abs(x.get()) > w * 0.27)) scheduleOnRN(buzz, 'tick');
      x.set(e.translationX);
      y.set(e.translationY * 0.35);
    },
    onDeactivate: (e) => {
      'worklet';
      const far = Math.abs(e.translationX) > w * 0.27 || Math.abs(e.velocityX) > 750;
      if (!far || e.canceled) {
        x.set(withSpring(0, SPRING.bouncy));
        y.set(withSpring(0, SPRING.bouncy));
        return;
      }
      const yes = e.translationX > 0;
      x.set(withTiming((yes ? 1 : -1) * w * 1.35, { duration: 200 }, (ok) => {
        'worklet';
        if (ok) scheduleOnRN(gone, yes);
      }));
    },
  });
  const a = useAnimatedStyle(() => ({
    opacity: d.get() > 2.6 ? 0 : 1,
    transform: [{ translateX: x.get() }, { translateY: y.get() + d.get() * 9 }, { rotate: `${x.get() / 21 + (d.get() % 2 < 1 ? 1 : -1) * Math.min(1, d.get()) * 1.6}deg` }, { scale: 1 - d.get() * 0.035 }],
  }));
  const yes = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, x.get() / (w * 0.27))), transform: [{ rotate: '-11deg' }, { scale: 0.8 + 0.2 * Math.min(1, Math.max(0, x.get()) / (w * 0.27)) }] }));
  const no = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, -x.get() / (w * 0.27))), transform: [{ rotate: '9deg' }, { scale: 0.8 + 0.2 * Math.min(1, Math.max(0, -x.get()) / (w * 0.27)) }] }));
  const stamp = (word: string) => (
    <View style={[s.stamp, { borderColor: word === 'yes' ? '#B0223C' : c.ink }]}>
      <Ink kind="h2" color={word === 'yes' ? '#B0223C' : c.ink}>
        {word}
      </Ink>
    </View>
  );
  return (
    <GestureDetector gesture={drag}>
      <Animated.View accessible={depth === 0} accessibilityLabel={`${idea.title}. ${idea.line}`} accessibilityHint="To the right is yes, to the left is not now" style={[s.card, { width: w, height: HIGH, zIndex: 10 - depth, backgroundColor: c.bg }, rest(t, depth ? 1 : 2), a]}>
        <View style={s.under}>
          <Fibre card strength={0.8} />
        </View>
        <View style={[s.rim, { borderColor: c.ink }]} />
        <Ink kind="h1" color={c.ink} center numberOfLines={3} adjustsFontSizeToFit>
          {idea.title}
        </Ink>
        <Ink color={c.ink} center style={s.line}>
          {idea.line}
        </Ink>
        {idea.far ? (
          <View style={s.far}>
            <Svg width={30} height={10}>
              <Path d="M1 5q3.5 -4 7 0t7 0t7 0t7 0" stroke={c.ink} strokeOpacity={0.6} strokeWidth={1.5} strokeDasharray="3.4 2.6" strokeLinecap="round" fill="none" />
            </Svg>
            <Ink kind="tiny" color={c.ink} style={s.line}>
              also from far away
            </Ink>
          </View>
        ) : null}
        <Animated.View style={[s.yes, yes]}>{stamp('yes')}</Animated.View>
        <Animated.View style={[s.no, no]}>{stamp('not now')}</Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

export const Deck = memo(function Deck() {
  const t = usePaper();
  const { width } = useWindowDimensions();
  const { uid, couple } = useSession();
  const them = useThem();
  const all = useList('deck');
  const mine = all.find((d) => d.by === uid)?.d ?? NOTHING;
  const theirs = all.find((d) => d.by === them.uid)?.d ?? NOTHING;
  const w = Math.min(width, 520) - 56;
  const order = useMemo(() => shuffled(IDEAS.map((_, i) => i), seedOf(couple?.id ?? '')), [couple?.id]);
  // The pile in my hand stays as it is while I go through it.
  const [hand, setHand] = useState(() => pile(order, mine, theirs));
  const [hurry, setHurry] = useState<'yes' | 'no'>();
  const now = useRef(mine);
  now.current = mine;
  const said = useCallback((i: number, yes: boolean) => {
    const m = now.current;
    setHurry(undefined);
    setHand((h) => h.filter((k) => k !== i));
    if (m.yes.includes(i) || m.no.includes(i)) return;
    if (yes) feel.pop();
    else buzz('light');
    store.put('deck', yes ? { yes: [...m.yes, i], no: m.no } : { yes: m.yes, no: [...m.no, i] }, { id: `deck:${store.me}` });
  }, []);
  const press = (yes: boolean) => {
    if (hurry) return;
    feel.tap();
    setHurry(yes ? 'yes' : 'no');
  };
  const match = both(mine, theirs);
  const again = () => {
    feel.paper();
    const next = { yes: mine.yes, no: [] };
    store.put('deck', next, { id: `deck:${store.me}` });
    setHand(pile(order, next, theirs));
  };
  return (
    <View style={s.all}>
      <View style={s.head}>
        <Ink kind="h2">What shall we do?</Ink>
        {match.length ? (
          <Ink kind="small" faint>
            {match.length === 1 ? 'one thing you both want' : `${match.length} things you both want`}
          </Ink>
        ) : null}
      </View>
      {hand.length ? (
        <>
          <View style={[s.pile, { height: HIGH + 26 }]}>
            {hand.slice(0, 3).map((i, depth) => <Card key={i} i={i} tone={TONES[order.indexOf(i) % TONES.length]} depth={depth} w={w} onSaid={said} hurry={depth ? undefined : hurry} />).reverse()}
          </View>
          <View style={s.acts}>
            <Stitched title="Not now" color={t.soft} onPress={() => press(false)} />
            <Label small title="Yes!" onPress={() => press(true)} />
          </View>
          <Ink kind="small" faint center style={s.why}>
            {them.name} only hears of it if you both say yes.
          </Ink>
        </>
      ) : (
        <Animated.View entering={FadeIn.duration(260)} style={s.done}>
          <Ink soft center>
            {mine.yes.length ? `You have been through all of them. What you both want hangs on the line below.` : 'Nothing at all? Then something of your own, on the line below.'}
          </Ink>
          {mine.no.length ? <Stitched title="Look at the others again" onPress={again} style={s.mid} /> : null}
        </Animated.View>
      )}
    </View>
  );
});

/* ------------------------------------------------- when both have said yes */

const TOLD = 'page:both-want';
/** Runs as long as the app is open: whoever hears first that you both want something, pegs it up and says it. */
export function useMatches() {
  const { uid, couple } = useSession();
  const them = useThem();
  const all = useList('deck');
  const { name } = them;
  const mine = all.find((d) => d.by === uid)?.d;
  const theirs = all.find((d) => d.by === couple?.them)?.d;
  const key = both(mine, theirs).join();
  useEffect(() => {
    const told: number[] = JSON.parse(kv.get(TOLD) ?? '[]');
    const fresh = key ? key.split(',').map(Number).filter((i) => !told.includes(i) && IDEAS[i]) : [];
    if (!fresh.length) return;
    kv.set(TOLD, JSON.stringify([...told, ...fresh]));
    for (const i of fresh) {
      const id = `wish:idea:${i}`;
      if (!store.get(id)) store.put('wish', { title: IDEAS[i].title, note: IDEAS[i].line, icon: '' }, { id });
    }
    const last = fresh[fresh.length - 1];
    const f = setTimeout(() => {
      feel.fanfare();
      burst({ kind: 'hearts', n: 16 });
      slip({ keep: 'heart', title: `You and ${name} both want this`, body: fresh.length > 1 ? `${IDEAS[last].title}, and ${fresh.length - 1} more. On the line with your wishes.` : `${IDEAS[last].title}. It hangs on the line with your wishes.`, onPress: () => openWish(`wish:idea:${last}`), ms: 6500 });
    }, 320);
    return () => clearTimeout(f);
    // Only when there is something new that you both want.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

const s = StyleSheet.create({
  all: { gap: 12 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginHorizontal: 22 },
  pile: { alignItems: 'center' },
  card: { position: 'absolute', top: 4, borderRadius: 4, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 26, gap: 6 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', borderRadius: 4, pointerEvents: 'none' },
  rim: { position: 'absolute', left: 7, right: 7, top: 7, bottom: 7, borderWidth: 1, borderRadius: 2, opacity: 0.22 },
  line: { opacity: 0.86 },
  far: { position: 'absolute', bottom: 14, flexDirection: 'row', alignItems: 'center', gap: 7 },
  stamp: { borderWidth: 2.6, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 1, backgroundColor: 'rgba(255,251,242,0.82)' },
  yes: { position: 'absolute', left: 18, top: 16, pointerEvents: 'none' },
  no: { position: 'absolute', right: 18, top: 16, pointerEvents: 'none' },
  acts: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 34 },
  why: { marginHorizontal: 22 },
  done: { marginHorizontal: 30, gap: 12, paddingVertical: 8 },
  mid: { alignSelf: 'center' },
});
