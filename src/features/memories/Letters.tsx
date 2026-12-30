/** The bundle of letters: some for now, some for a certain day, some for when you need them. */
import { type ComponentRef, memo, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, useLongPressGesture } from 'react-native-gesture-handler';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { OPEN_WHEN, openWhen } from '@/content/letters';
import { gifts, store, useDoc, useList, useMe, useSession, useThem } from '@/data';
import type { Day, LetterWhen } from '@/data/types';
import { at } from '@/features/Secret';
import { buzz, feel, play } from '@/feel';
import { addDays, ago, dayOf, longDate, shortDate } from '@/lib/dates';
import { burst } from '@/paper/Burst';
import { Calendar } from '@/paper/Calendar';
import { LetterPaper, Pick, Shake } from '@/paper/forms';
import { Fibre, Ink, Label, Press, rest, Stitched, usePaper } from '@/paper/kit';
import { ask, sheet, slip } from '@/paper/Over';
import { Portrait } from '@/paper/portrait';
import { SPRING } from '@/theme';

import { Envelope, letterIn, Lines, PAPERS, Wax, WAX } from './Envelope';

const label = (w: LetterWhen) => (w.t === 'open' ? `when ${openWhen(w.tag)}` : w.t === 'day' ? `on ${shortDate(w.day)}` : '');

/** `mine`: only to read what is there. There is nobody one could write to. */
export const Letters = memo(function Letters({ mine: solo }: { mine?: boolean }) {
  const { uid } = useSession();
  const them = useThem();
  const letters = useList('letter');
  const opened = useList('opened');
  const waiting = useList('gift');
  const list = useMemo(() => {
    const seen = new Map(opened.map((o) => [o.d.letter, o.at]));
    return [
      // On their way: I may see that something is coming, not what.
      ...waiting.filter((g) => g.d.letter && g.by !== uid).map((g) => ({ id: g.id, paper: 0, seal: 0, mine: false, open: false, top: `opens ${shortDate(dayOf(g.d.opens))}`, sub: `from ${them.name}`, at: g.at, press: () => slip({ keep: 'letter', title: 'Not yet', body: `It opens by itself on ${longDate(dayOf(g.d.opens))}.` }) })),
      ...letters.map((l) => {
        const mine = l.by === uid;
        const when = seen.get(l.id);
        const later = waiting.find((g) => g.d.of === l.id);
        return { id: l.id, paper: l.d.paper, seal: l.d.seal, mine, open: !!when, top: label(l.d.when) || l.d.title, sub: mine ? (later ? `leaves ${shortDate(dayOf(later.d.opens))}` : when ? `opened ${ago(when)}` : 'not opened yet') : when ? `from ${them.name}` : 'sealed', at: l.at, press: () => openLetter(l.id) };
      }),
    ].sort((a, b) => Number(a.mine) - Number(b.mine) || Number(a.open) - Number(b.open) || b.at - a.at);
  }, [letters, opened, them.name, uid, waiting]);
  if (solo && !list.length) return null;
  return (
    <View>
      <View style={s.head}>
        <Ink kind="h2">Letters</Ink>
        {solo ? null : <Stitched title="Write one" onPress={() => sheet.open(<WriteSheet />)} />}
      </View>
      {list.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
          {list.map((l, i) => (
            <Press key={l.id} label={`${l.top || 'A letter'}, ${l.sub}`} tilt={(i % 3) * 1.6 - 1.6} onPress={l.press} style={s.one}>
              <View style={[l.open && s.room]}>
                <Envelope width={148} paper={l.paper} seal={l.seal} opened={l.open} />
              </View>
              <Ink kind="handSmall" center numberOfLines={2} style={s.top}>
                {l.top || 'for you'}
              </Ink>
              <Ink kind="tiny" faint center numberOfLines={1}>
                {l.sub}
              </Ink>
            </Press>
          ))}
        </ScrollView>
      ) : (
        <Ink soft style={s.none}>
          One for a bad day, one for your next fight, one for a day far away. {them.name} finds them here, sealed.
        </Ink>
      )}
    </View>
  );
});

/* ----------------------------------------------------------------- reading */

function Paper({ children, tall }: { children: ReactNode; tall?: number }) {
  const t = usePaper();
  return (
    <View style={[s.paper, { backgroundColor: t.cream.bg, minHeight: tall }, rest(t, 2)]}>
      <View style={s.under}>
        <Fibre card strength={0.8} />
      </View>
      {children}
    </View>
  );
}

/** So far the letter looks out of its envelope before it is taken out. */
const OUT = 0.78;

/**
 * A letter, and before it was read the envelope around it. The page is there from the beginning,
 * unseen, so the paper under it never changes its size. When the seal is broken the envelope sinks
 * away, and the very sheet that came out of it grows into the page: its lines become the words.
 */
function ReadSheet({ id }: { id: string }) {
  const t = usePaper();
  const { width, height, fontScale } = useWindowDimensions();
  const { uid } = useSession();
  const me = useMe();
  const them = useThem();
  const l = useDoc('letter', id);
  const was = !!useDoc('opened', `opened:${id}`);
  const mine = l?.by === uid;
  const [came] = useState(!was && !mine);
  const [sealed, setSealed] = useState(came);
  const crack = useSharedValue(0);
  const open = useSharedValue(0);
  const rise = useSharedValue(0);
  const shake = useSharedValue(0);
  const fall = useSharedValue(0);
  const grow = useSharedValue(came ? 0 : 1);
  const from = useSharedValue({ x: 0, y: 0, w: 1, h: 1 });
  const box = useRef<ComponentRef<typeof View>>(null);
  const page = useRef<ComponentRef<typeof View>>(null);
  const w = Math.min(width - 90, 300, height * 0.36);
  const room = came ? w * 1.16 + 150 * fontScale : 0;

  const takeOut = () => {
    feel.paper();
    box.current?.measureInWindow((bx, by, bw, bh) =>
      page.current?.measureInWindow((px, py, pw, ph) => {
        const a = letterIn(bw, bh, OUT);
        if (pw && ph) from.set({ x: bx + a.x - px, y: by + a.y - py, w: a.w / pw, h: a.h / ph });
        grow.set(withSpring(1, SPRING.gentle));
      }),
    );
    setTimeout(() => {
      setSealed(false);
      if (!grow.get()) grow.set(1);
    }, 900);
  };
  const broken = () => {
    if (l && !mine) store.put('opened', { letter: id }, { id: `opened:${id}` });
    play('seal', 0.6);
    buzz('success');
    setTimeout(takeOut, 1320);
  };
  const breaks = () => {
    'worklet';
    shake.set(withTiming(0, { duration: 60 }));
    crack.set(withTiming(0, { duration: 260 }));
    open.set(withSpring(1, { mass: 1, damping: 16, stiffness: 70 }));
    rise.set(withDelay(420, withSpring(OUT, { mass: 1, damping: 17, stiffness: 60 })));
    fall.set(withDelay(1040, withTiming(1, { duration: 280, easing: Easing.in(Easing.quad) })));
  };
  const hold = useLongPressGesture({
    minDuration: 620,
    maxDistance: 60,
    onBegin: () => {
      'worklet';
      crack.set(withTiming(1, { duration: 620 }));
      shake.set(withRepeat(withSequence(withTiming(1, { duration: 46 }), withTiming(-1, { duration: 46 })), -1));
      scheduleOnRN(buzz, 'light');
    },
    onActivate: () => {
      'worklet';
      if (open.get() > 0) return;
      breaks();
      scheduleOnRN(broken);
    },
    onFinalize: () => {
      'worklet';
      if (open.get() > 0) return;
      shake.set(withTiming(0, { duration: 80 }));
      crack.set(withTiming(0, { duration: 160 }));
    },
  });
  const env = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() * 2.4 * crack.get() }, { rotate: `${shake.get() * 0.8 * crack.get()}deg` }, { scale: 1 + 0.04 * crack.get() }] }));
  const talk = useAnimatedStyle(() => ({ opacity: 1 - fall.get() }));
  const envelope = useAnimatedStyle(() => ({ opacity: grow.get() > 0 ? 0 : 1 }));
  const sheetOut = useAnimatedStyle(() => {
    const g = grow.get();
    const f = from.get();
    return { opacity: g > 0 ? 1 : 0, transform: [{ translateX: f.x * (1 - g) }, { translateY: f.y * (1 - g) }, { scaleX: f.w + (1 - f.w) * g }, { scaleY: f.h + (1 - f.h) * g }] };
  });
  const lines = useAnimatedStyle(() => ({ opacity: interpolate(grow.get(), [0, 0.45], [1, 0], 'clamp') }));
  const words = useAnimatedStyle(() => ({ opacity: interpolate(grow.get(), [0.12, 0.75], [0, 1], 'clamp') }));
  if (!l) return null;
  const by = mine ? me : them;
  return (
    <View style={[s.reading, { minHeight: room }]}>
      <ScrollView showsVerticalScrollIndicator={false} scrollEnabled={!sealed} aria-hidden={sealed} style={s.scroll} contentContainerStyle={s.in}>
        <View ref={page} collapsable={false}>
          <Animated.View style={[s.corner, sheetOut]}>
            <Paper tall={Math.max(height * 0.4, room - 22)}>
              {came ? (
                <Animated.View style={[StyleSheet.absoluteFill, lines]}>
                  <Lines />
                </Animated.View>
              ) : null}
              <Animated.View style={[s.words, words]}>
                {l.d.when.t !== 'now' ? (
                  <Ink kind="tiny" color="#94766B">
                    {l.d.when.t === 'open' ? `open when ${openWhen(l.d.when.tag)}` : `for ${longDate(l.d.when.day)}`}
                  </Ink>
                ) : null}
                <Ink kind="hand" color={t.cream.ink} style={s.body}>
                  {l.d.body}
                </Ink>
                <View style={s.sign}>
                  <Ink kind="handBig" color="#8E2036">
                    {by.name}
                  </Ink>
                  <Portrait cast={{ ...by.look, eyes: 'happy', mouth: 'kiss', blush: 2 }} size={58} />
                </View>
                <Ink kind="tiny" color="#94766B" style={s.date}>
                  {longDate(dayOf(l.at))}
                </Ink>
              </Animated.View>
            </Paper>
          </Animated.View>
        </View>
        {mine ? (
          <View style={s.acts}>
            <Ink soft>{l.me ? 'It has not left yet.' : was ? `${them.name} has read it.` : `${them.name} has not opened it yet.`}</Ink>
            <Stitched
              title={l.me ? 'Do not send it' : 'Take it back'}
              color={t.faint}
              onPress={async () => {
                if (!(await ask({ title: l.me ? 'Throw this letter away?' : 'Take this letter back?', yes: 'Yes', no: 'Leave it' }))) return;
                void gifts.unwrap(id);
                store.drop(id);
                store.drop(`opened:${id}`);
                feel.paper();
                sheet.close();
              }}
            />
          </View>
        ) : null}
      </ScrollView>
      {sealed ? (
        <Animated.View style={[StyleSheet.absoluteFill, s.closed, envelope]}>
          <Animated.View style={talk}>
            <Ink kind="h1" center>
              {l.d.when.t === 'open' ? `Open when ${openWhen(l.d.when.tag)}` : `A letter from ${them.name}`}
            </Ink>
          </Animated.View>
          <View style={{ paddingTop: w * 0.5 }}>
            <GestureDetector gesture={hold}>
              <Animated.View style={env} accessible accessibilityRole="button" accessibilityLabel="Sealed envelope" accessibilityHint="Hold to break the seal" accessibilityActions={ACTIVATE} onAccessibilityAction={() => { breaks(); broken(); }}>
                <View ref={box} collapsable={false}>
                  <Envelope width={w} paper={l.d.paper} seal={l.d.seal} open={open} out={rise} fall={fall} />
                </View>
              </Animated.View>
            </GestureDetector>
          </View>
          <Animated.View style={talk}>
            <Ink soft center>
              {l.d.when.t === 'open' ? 'Is it that kind of day? Hold the seal to break it. It only breaks once.' : 'Hold the seal to break it.'}
            </Ink>
          </Animated.View>
        </Animated.View>
      ) : null}
    </View>
  );
}
const ACTIVATE = [{ name: 'activate' }];
export const openLetter = (id: string) => sheet.open(<ReadSheet id={id} />);

/* ----------------------------------------------------------------- writing */

/** `midnight`: for the first second of a new year. Then there is nothing to choose about when. */
export function WriteSheet({ midnight }: { midnight?: { day: Day; year: number } }) {
  const t = usePaper();
  const them = useThem();
  const today = dayOf();
  const [body, setBody] = useState('');
  const [when, setWhen] = useState<LetterWhen>(midnight ? { t: 'day', day: midnight.day } : { t: 'now' });
  const [day, setDay] = useState<Day>(midnight?.day ?? addDays(today, 30));
  const [paper, setPaper] = useState(midnight ? 3 : 0);
  const [seal, setSeal] = useState(0);
  const [n, setN] = useState(0);
  const press = useSharedValue(1);
  const wax = useAnimatedStyle(() => ({ transform: [{ scale: press.get() }] }));
  useEffect(() => {
    press.set(withSequence(withTiming(1.5, { duration: 1 }), withSpring(1, SPRING.bouncy)));
  }, [press, seal]);
  const done = () => {
    if (!body.trim()) {
      feel.oops();
      return setN(n + 1);
    }
    const w: LetterWhen = when.t === 'day' ? { t: 'day', day } : when;
    const later = w.t === 'day';
    const d = store.put('letter', { to: 'you', title: '', body: body.trim(), when: w, paper, seal }, { me: later });
    if (later) gifts.wrap(d.id, at(day, midnight ? 0 : 8), false, true);
    play('seal', 0.6);
    buzz('success');
    sheet.close();
    burst({ kind: 'sparkles', n: 16 });
    slip({ keep: 'letter', title: 'Sealed', body: midnight ? 'It opens at midnight, on the second.' : later ? `${them.name} sees the envelope, and it opens on ${longDate(day)}.` : `${them.name} finds it in the album.`, ms: 4600 });
  };
  return (
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={s.scroll} contentContainerStyle={s.in}>
      <Ink kind="h1">{midnight ? `For ${midnight.year}` : `A letter for ${them.name}`}</Ink>
      <Shake n={n}>
        <LetterPaper value={body} onChange={setBody} placeholder={midnight ? `${them.name}, next year i want us to` : `${them.name}, my love,`} max={6000} />
      </Shake>
      {midnight ? <Ink soft>{them.name} sees that something is waiting, but not what. It opens at midnight.</Ink> : null}
      {midnight ? null : <Ink kind="h3">When may it be opened?</Ink>}
      {midnight ? null : <View style={s.picks}>
        <Pick label="Right away" on={when.t === 'now'} onPress={() => setWhen({ t: 'now' })} />
        <Pick label="On a day" on={when.t === 'day'} onPress={() => setWhen({ t: 'day', day })} />
        {OPEN_WHEN.map((o) => <Pick key={o.id} label={`When ${o.says}`} on={when.t === 'open' && when.tag === o.id} onPress={() => setWhen({ t: 'open', tag: o.id })} />)}
      </View>}
      {when.t === 'day' && !midnight ? <Calendar value={day} onChange={setDay} from={addDays(today, 1)} /> : null}
      <View style={s.make}>
        <Envelope width={148} paper={paper} seal={seal} />
        <View style={s.choose}>
          <View style={s.papers}>
            {PAPERS.map((c, i) => (
              <Pressable key={c} accessibilityRole="radio" accessibilityLabel={`${c} paper`} accessibilityState={{ checked: paper === i }} hitSlop={5} onPress={() => { buzz('light'); setPaper(i); }} style={[s.scrap, { backgroundColor: t[c].bg, borderColor: paper === i ? t.thread : t.line, transform: [{ rotate: `${(i % 3) * 5 - 5}deg` }, { translateY: paper === i ? -4 : 0 }] }]} />
            ))}
          </View>
          <View style={s.papers}>
            {WAX.map((x, i) => (
              <Pressable key={x.name} accessibilityRole="radio" accessibilityLabel={`${x.name} wax`} accessibilityState={{ checked: seal === i }} hitSlop={4} onPress={() => { buzz('light'); setSeal(i); }}>
                <Animated.View style={seal === i ? wax : undefined}>
                  <Wax size={seal === i ? 34 : 28} seal={i} />
                </Animated.View>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
      <Label title="Seal it" onPress={done} style={s.main} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginHorizontal: 22, marginBottom: 8 },
  row: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 6, gap: 14, alignItems: 'flex-end' },
  one: { width: 148, alignItems: 'center', gap: 2 },
  // An open flap stands up by three fifths of the envelope, and the row must not cut it off.
  room: { paddingTop: 58 },
  top: { marginTop: 8 },
  none: { marginHorizontal: 22 },
  paper: { padding: 22, paddingTop: 20, borderRadius: 2, gap: 8 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  body: { lineHeight: 35 },
  sign: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6, marginTop: 10 },
  date: { alignSelf: 'flex-end' },
  reading: { flexShrink: 1 },
  corner: { transformOrigin: 'left top' },
  words: { gap: 8 },
  closed: { alignItems: 'center', justifyContent: 'center', gap: 22, paddingBottom: 18 },
  scroll: { flexShrink: 1, marginHorizontal: -22 },
  in: { paddingHorizontal: 22, paddingBottom: 22, gap: 16 },
  acts: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  picks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 8 },
  make: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 6 },
  choose: { flex: 1, gap: 16 },
  // Five fit beside the envelope. On a narrow phone the fifth goes below, with room of its own.
  papers: { flexDirection: 'row', gap: 9, alignItems: 'center', minHeight: 36, flexWrap: 'wrap' },
  scrap: { width: 26, height: 30, borderWidth: 1.6, borderRadius: 2 },
  main: { alignSelf: 'center' },
});
