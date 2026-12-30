/**
 * Eight stamps for the first weeks. A new couple sees at a glance what there is, and a tap leads there. Whoever of
 * you does it, both get the postmark. When all eight are there, there are fireworks for a day. Nobody has to: it
 * can be put away, and after a month it is gone by itself.
 */
import { type ComponentRef, memo, useEffect, useMemo, useRef } from 'react';
import { router } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import type { Question } from '@/content/questions';
import { kv, useList } from '@/data';
import type { Day } from '@/data/types';
import { toChat } from '@/features/chat/warm';
import { WriteSheet } from '@/features/memories/Letters';
import { buzz, feel, play } from '@/feel';
import { dayOf, daysBetween, shortDate } from '@/lib/dates';
import { type First, FIRSTS, firstsOf, fullOn, type Stamped, YOUNG } from '@/lib/firsts';
import { burst } from '@/paper/Burst';
import type { KeepName } from '@/paper/keep';
import { type CardName, Ink, Keep, Postmark, Press, Stitched, Teeth, usePaper } from '@/paper/kit';
import { sheet } from '@/paper/Over';
import { SPRING } from '@/theme';

import { openPin } from './Pinned';
import { toGlance } from './places';
import { openAnswer, openDate } from './sheets';

const WHAT: Record<First, { label: string; keep: KeepName; tone: CardName }> = {
  touch: { label: 'a kiss', keep: 'kiss', tone: 'blush' },
  msg: { label: 'a message', keep: 'tins', tone: 'butter' },
  answer: { label: 'a question', keep: 'bottle', tone: 'marina' },
  move: { label: 'a game', keep: 'cup', tone: 'sage' },
  glance: { label: 'a photo', keep: 'camera', tone: 'marina' },
  pinned: { label: 'a note', keep: 'heart', tone: 'sage' },
  event: { label: 'a date', keep: 'proud', tone: 'blush' },
  letter: { label: 'a letter', keep: 'letter', tone: 'butter' },
};
const ACROSS = 4;
const GAP = 12;
/** `page:` is forgotten with the person it was about: a new couple gets a new sheet. */
const [GIVEN, AWAY, FULL] = ['page:stamps', 'page:stamps-away', 'page:stamps-full'];

const read = (): Stamped => {
  try {
    return JSON.parse(kv.get(GIVEN) ?? '{}') as Stamped;
  } catch {
    return {};
  }
};
export const wasFullOn = (): Day | undefined => kv.get(FULL) ?? undefined;
/** Is there a sheet to show? For a young couple, until it is full or put away. On the day itself it stays. */
export const hasSheet = (coupleAt: number | undefined, today: Day, full: Day | undefined) => !!coupleAt && daysBetween(dayOf(coupleAt), today) <= YOUNG && !kv.get(AWAY) && (!full || full === today);

function One({ k, at, w, onPress }: { k: First; at?: number; w: number; onPress: (k: First, x: number, y: number) => void }) {
  const t = usePaper();
  const { label, keep, tone } = WHAT[k];
  const h = Math.round(w * 1.14);
  const done = at !== undefined;
  const p = useSharedValue(done ? 1 : 0);
  const was = useRef(done);
  const box = useRef<ComponentRef<typeof View>>(null);
  // The postmark comes down before my eyes, a moment after I am back on this page.
  useEffect(() => {
    if (done === was.current) return;
    was.current = done;
    if (!done) return;
    p.set(withDelay(520, withSpring(1, SPRING.squish)));
    const f = setTimeout(() => {
      buzz('heavy');
      play('tap', 0.7);
    }, 590);
    return () => clearTimeout(f);
  }, [done, p]);
  const mark = useAnimatedStyle(() => ({ opacity: Math.min(1, p.get() * 2.4), transform: [{ scale: 1.8 - 0.8 * p.get() }] }));
  return (
    <View style={{ width: w }}>
      <View ref={box} collapsable={false}>
        <Press
          label={done ? `${label}: done, on ${shortDate(dayOf(at))}` : `Try ${label}`}
          tilt={((FIRSTS.indexOf(k) * 5) % 4) * 0.5 - 0.7}
          onPress={() => (done ? feel.tap() : box.current?.measureInWindow((x, y, bw, bh) => onPress(k, x + bw / 2, y + bh * 0.45)))}
          style={{ width: w, height: h }}>
          <Teeth w={w} h={h} />
          <View style={[s.inner, { backgroundColor: done ? t[tone].bg : t.night ? '#DCCBB1' : '#F6ECDC' }]}>
            <Keep name={keep} size={w * 0.78} style={done ? undefined : s.pale} />
          </View>
          {done ? (
            <Animated.View style={[s.mark, mark]}>
              <Postmark text={shortDate(dayOf(at))} size={w * 0.6} style={{ right: -w * 0.1, bottom: -w * 0.08 }} />
            </Animated.View>
          ) : null}
        </Press>
      </View>
      <Ink kind="small" center soft={done} numberOfLines={1} style={s.label} maxFontSizeMultiplier={1.1}>
        {label}
      </Ink>
    </View>
  );
}

export const Firsts = memo(function Firsts({ them, q, onKiss, onFull, onAway, pretend }: { them: string; q: Question; onKiss: (x: number, y: number) => void; /** All eight are there, and since when. */ onFull: (day: Day) => void; onAway: () => void; /** While building: so many are there. */ pretend?: number }) {
  const t = usePaper();
  const { width } = useWindowDimensions();
  const w = Math.floor((Math.min(width, 480) - 44 - GAP * (ACROSS - 1)) / ACROSS);
  const [touch, msg, answer, move] = [useList('touch'), useList('msg'), useList('answer'), useList('move')];
  const [glance, pinned, event, letter] = [useList('glance'), useList('pinned'), useList('event'), useList('letter')];
  const kept = useRef<Stamped>(undefined);
  const now = useMemo(() => {
    if (pretend !== undefined) return Object.fromEntries(FIRSTS.slice(0, pretend).map((k) => [k, Date.now()])) as Stamped;
    const lists = { touch, msg, answer, move, glance, pinned, event, letter };
    return (kept.current = firstsOf((k) => lists[k], kept.current ?? read()));
  }, [answer, event, glance, letter, move, msg, pinned, pretend, touch]);
  const json = JSON.stringify(now);
  useEffect(() => {
    if (pretend === undefined && json !== kv.get(GIVEN)) kv.set(GIVEN, json);
  }, [json, pretend]);
  const n = FIRSTS.filter((k) => now[k] !== undefined).length;
  const full = fullOn(now);
  const was = useRef(full);
  useEffect(() => {
    if (!full) return;
    const fresh = !was.current;
    was.current = full;
    kv.set(FULL, full);
    onFull(full);
    if (!fresh) return;
    const f = setTimeout(() => {
      feel.fanfare();
      burst({ kind: 'confetti' });
    }, 1100);
    return () => clearTimeout(f);
  }, [full, onFull]);
  const go = (k: First, x: number, y: number) => {
    if (k === 'touch') return onKiss(x, y);
    feel.paper();
    if (k === 'msg') return toChat();
    if (k === 'answer') return openAnswer(q);
    if (k === 'move') return router.navigate('/together');
    if (k === 'glance') return toGlance();
    if (k === 'pinned') return openPin();
    if (k === 'event') return openDate();
    sheet.open(<WriteSheet />);
  };
  return (
    <View style={s.all}>
      <View style={s.head}>
        <Ink kind="h2">Eight things to try</Ink>
        <Ink kind="small" faint>
          {n} of 8
        </Ink>
      </View>
      {[0, 1].map((r) => (
        <View key={r} style={s.row}>
          {FIRSTS.slice(r * ACROSS, r * ACROSS + ACROSS).map((k) => <One key={k} k={k} at={now[k]} w={w} onPress={go} />)}
        </View>
      ))}
      <Ink soft style={s.why}>
        {full ? `All eight. Today the sky is yours: tap it, and a rocket goes up. ${them} sees it too.` : `It does not matter who of you does it, the stamp is for both. With all eight you get fireworks for a day.`}
      </Ink>
      {full ? null : <Stitched title="Put it away" color={t.faint} onPress={() => { kv.set(AWAY, '1'); feel.paper(); onAway(); }} />}
    </View>
  );
});

const s = StyleSheet.create({
  all: { paddingHorizontal: 22, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  inner: { position: 'absolute', left: 5, top: 5, right: 5, bottom: 5, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  pale: { opacity: 0.34 },
  mark: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  label: { marginTop: 5 },
  why: { paddingTop: 2 },
});
