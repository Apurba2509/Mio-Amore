/** The bundle of letters: some for now, some for a certain day, some for when you need them. */
import { memo, type ReactNode, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, useLongPressGesture } from 'react-native-gesture-handler';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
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

import { Envelope, PAPERS, Wax, WAX } from './Envelope';

const label = (w: LetterWhen) => (w.t === 'open' ? `when ${openWhen(w.tag)}` : w.t === 'day' ? `on ${shortDate(w.day)}` : '');

export const Letters = memo(function Letters() {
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
  return (
    <View>
      <View style={s.head}>
        <Ink kind="h2">Letters</Ink>
        <Stitched title="Write one" onPress={() => sheet.open(<WriteSheet />)} />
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
          One for a sleepless night, one for your next fight, one for a day far away. {them.name} finds them here, sealed.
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

function ReadSheet({ id }: { id: string }) {
  const t = usePaper();
  const { width, height } = useWindowDimensions();
  const { uid } = useSession();
  const me = useMe();
  const them = useThem();
  const l = useDoc('letter', id);
  const was = !!useDoc('opened', `opened:${id}`);
  const mine = l?.by === uid;
  const [out, setOut] = useState(was || mine);
  const crack = useSharedValue(0);
  const open = useSharedValue(0);
  const rise = useSharedValue(0);
  const shake = useSharedValue(0);
  const w = Math.min(width - 90, 300);
  const broken = () => {
    if (l && !mine) store.put('opened', { letter: id }, { id: `opened:${id}` });
    play('seal', 0.6);
    buzz('success');
    setTimeout(() => {
      feel.paper();
      setOut(true);
    }, 1250);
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
      shake.set(withTiming(0, { duration: 60 }));
      open.set(withSpring(1, { mass: 1, damping: 16, stiffness: 70 }));
      rise.set(withDelay(420, withSpring(0.78, { mass: 1, damping: 17, stiffness: 60 })));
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
  if (!l) return null;
  const from = mine ? me : them;
  if (!out) {
    return (
      <View style={s.closed}>
        <Ink kind="h1" center>
          {l.d.when.t === 'open' ? `Open when ${openWhen(l.d.when.tag)}` : `A letter from ${them.name}`}
        </Ink>
        <View style={{ paddingTop: w * 0.5 }}>
          <GestureDetector gesture={hold}>
            <Animated.View style={env} accessible accessibilityRole="button" accessibilityLabel="Sealed envelope" accessibilityHint="Hold to break the seal" accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={broken}>
              <Envelope width={w} paper={l.d.paper} seal={l.d.seal} open={open} out={rise} />
            </Animated.View>
          </GestureDetector>
        </View>
        <Ink soft center>
          {l.d.when.t === 'open' ? 'Is it that kind of day? Hold the seal to break it. It only breaks once.' : 'Hold the seal to break it.'}
        </Ink>
      </View>
    );
  }
  return (
    <ScrollView showsVerticalScrollIndicator={false} style={s.scroll} contentContainerStyle={s.in}>
      <Animated.View entering={FadeIn.duration(420)}>
        <Paper tall={height * 0.4}>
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
              {from.name}
            </Ink>
            <Portrait cast={{ ...from.look, eyes: 'happy', mouth: 'kiss', blush: 2 }} size={58} />
          </View>
          <Ink kind="tiny" color="#94766B" style={s.date}>
            {longDate(dayOf(l.at))}
          </Ink>
        </Paper>
      </Animated.View>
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
  );
}
export const openLetter = (id: string) => sheet.open(<ReadSheet id={id} />);

/* ----------------------------------------------------------------- writing */

export function WriteSheet() {
  const t = usePaper();
  const them = useThem();
  const today = dayOf();
  const [body, setBody] = useState('');
  const [when, setWhen] = useState<LetterWhen>({ t: 'now' });
  const [day, setDay] = useState<Day>(addDays(today, 30));
  const [paper, setPaper] = useState(0);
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
    if (later) gifts.wrap(d.id, at(day, 8), false, true);
    play('seal', 0.6);
    buzz('success');
    sheet.close();
    burst({ kind: 'sparkles', n: 16 });
    slip({ keep: 'letter', title: 'Sealed', body: later ? `${them.name} sees the envelope, and it opens on ${longDate(day)}.` : `${them.name} finds it in the album.`, ms: 4600 });
  };
  return (
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={s.scroll} contentContainerStyle={s.in}>
      <Ink kind="h1">A letter for {them.name}</Ink>
      <Shake n={n}>
        <LetterPaper value={body} onChange={setBody} placeholder={`${them.name}, my love,`} max={6000} />
      </Shake>
      <Ink kind="h3">When may it be opened?</Ink>
      <View style={s.picks}>
        <Pick label="Right away" on={when.t === 'now'} onPress={() => setWhen({ t: 'now' })} />
        <Pick label="On a day" on={when.t === 'day'} onPress={() => setWhen({ t: 'day', day })} />
        {OPEN_WHEN.map((o) => <Pick key={o.id} label={`When ${o.says}`} on={when.t === 'open' && when.tag === o.id} onPress={() => setWhen({ t: 'open', tag: o.id })} />)}
      </View>
      {when.t === 'day' ? <Calendar value={day} onChange={setDay} from={addDays(today, 1)} /> : null}
      <View style={s.make}>
        <Envelope width={170} paper={paper} seal={seal} />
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
  room: { paddingTop: 46 },
  top: { marginTop: 8 },
  none: { marginHorizontal: 22 },
  paper: { padding: 22, paddingTop: 20, borderRadius: 2, gap: 8 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  body: { lineHeight: 35 },
  sign: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6, marginTop: 10 },
  date: { alignSelf: 'flex-end' },
  closed: { alignItems: 'center', gap: 22, paddingBottom: 18 },
  scroll: { flexShrink: 1, marginHorizontal: -22 },
  in: { paddingHorizontal: 22, paddingBottom: 22, gap: 16 },
  acts: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  picks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 8 },
  make: { flexDirection: 'row', alignItems: 'center', gap: 18, paddingVertical: 6 },
  choose: { flex: 1, gap: 16 },
  papers: { flexDirection: 'row', gap: 9, alignItems: 'center', height: 36, flexWrap: 'wrap' },
  scrap: { width: 26, height: 30, borderWidth: 1.6, borderRadius: 2 },
  main: { alignSelf: 'center' },
});
