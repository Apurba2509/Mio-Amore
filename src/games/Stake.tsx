/** What you play for. A game with a back rub in it is another game. Whoever loses owes it, until it is paid. */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeOut, LinearTransition, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { STAKES } from '@/content/games';
import { type Someone, store, useList, useSession } from '@/data';
import type { Doc } from '@/data/types';
import { buzz, feel } from '@/feel';
import { burst } from '@/paper/Burst';
import { Field } from '@/paper/forms';
import { Fibre, Ink, Label, Press, rest, Stitched, usePaper } from '@/paper/kit';
import { ask, sheet } from '@/paper/Over';
import { Roll } from '@/paper/Roll';
import type { CardName } from '@/paper/theme';
import { SPRING } from '@/theme';

const TONES: CardName[] = ['butter', 'blush', 'sage', 'marina'];

function StakeSheet({ id, now }: { id: string; now?: string }) {
  const t = usePaper();
  const [own, setOwn] = useState(now && !STAKES.includes(now) ? now : '');
  const take = (stake: string | undefined) => {
    store.edit<'game'>(id, { stake });
    feel.paper();
    sheet.close();
  };
  return (
    <Roll>
      <Ink kind="h1">What do you play for?</Ink>
      <View style={s.slips}>
        {STAKES.map((k, i) => {
          const c = t[TONES[i % 4]];
          return (
            <Press key={k} label={k} tilt={((i * 5) % 7) * 0.6 - 1.8} onPress={() => take(k)} style={[s.slip, { backgroundColor: c.bg }, rest(t, now === k ? 2 : 1)]}>
              <Ink kind="bold" color={c.ink}>
                {k}
              </Ink>
            </Press>
          );
        })}
      </View>
      <Field value={own} onChangeText={setOwn} placeholder="or something only you two know" maxLength={40} accessibilityLabel="Your own" returnKeyType="done" onEnter={(x) => x.trim() && take(x.trim())} />
      <View style={s.row}>
        <Label title="Play for that" onPress={() => (own.trim() ? take(own.trim()) : feel.oops())} />
        {now ? <Stitched title="Just for fun" color={t.faint} onPress={() => take(undefined)} /> : null}
      </View>
    </Roll>
  );
}

/** Above the board. It can be changed until somebody has made a move. */
export function Stake({ id, stake, open }: { id: string; stake?: string; open: boolean }) {
  const t = usePaper();
  if (!stake && !open) return null;
  if (!stake) return <Stitched title="What do you play for?" onPress={() => sheet.open(<StakeSheet id={id} />)} style={s.mid} />;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`You play for ${stake}`} disabled={!open} onPress={() => { buzz('light'); sheet.open(<StakeSheet id={id} now={stake} />); }} style={s.mid}>
      <View style={s.line}>
        <Ink kind="small" faint>
          for
        </Ink>
        <Ink kind="hand" color={t.night ? '#F08A98' : t.cherry}>
          {stake}
        </Ink>
      </View>
    </Pressable>
  );
}

/** A stamp comes down from above. */
const down = () => {
  'worklet';
  return { initialValues: { opacity: 0, transform: [{ scale: 2.4 }, { rotate: '-26deg' }] }, animations: { opacity: withTiming(1, { duration: 90 }), transform: [{ scale: withSpring(1, SPRING.squish) }, { rotate: withSpring('-9deg', SPRING.squish) }] } };
};

/** Everything that is still owed, by either of you. Whoever gets it says when it is paid. */
export function Owed({ them }: { them: Someone }) {
  const t = usePaper();
  const { uid } = useSession();
  // The one that has just been paid gets its stamp, and only then it goes.
  const [paid, setPaid] = useState<string>();
  const list = useList('game').filter((g) => g.d.stake && g.d.over?.won && (!g.d.paid || g.id === paid)).slice(-8).reverse();
  const pay = async (g: Doc<'game'>) => {
    if (!(await ask({ title: `${g.d.stake?.replace(/^./, (c) => c.toUpperCase())}: is it paid?`, body: `Then ${them.name} is free again.`, yes: 'It was lovely', no: 'Not yet' }))) return;
    setPaid(g.id);
    store.edit<'game'>(g.id, { paid: 1 });
    feel.yay();
    burst({ kind: 'hearts', n: 14 });
    setTimeout(() => setPaid((x) => (x === g.id ? undefined : x)), 1500);
  };
  if (!list.length) return null;
  return (
    <Animated.View exiting={FadeOut.duration(200)} style={s.owed}>
      <Ink kind="h2">Still owed</Ink>
      {list.map((g, i) => {
        const mine = g.d.over!.won === uid;
        const c = t[mine ? 'butter' : 'blush'];
        return (
          <Animated.View key={g.id} layout={LinearTransition.duration(240)} exiting={FadeOut.duration(200)}>
            <Press label={mine ? `${them.name} owes you ${g.d.stake}` : `You owe ${them.name} ${g.d.stake}`} tilt={(i % 2) * 0.8 - 0.4} onPress={() => (mine && !g.d.paid ? void pay(g) : feel.tick())} style={[s.bill, { backgroundColor: c.bg }, rest(t, 1)]}>
              <View style={s.under}>
                <Fibre card strength={0.8} />
              </View>
              <Svg width={12} height={46}>
                <Path d="M6 2V44" stroke={c.ink} strokeOpacity={0.4} strokeWidth={2.6} strokeDasharray="0.1 6" strokeLinecap="round" />
              </Svg>
              <View style={s.words}>
                <Ink kind="h3" color={c.ink}>
                  {g.d.stake}
                </Ink>
                <Ink kind="small" color={c.ink}>
                  {mine ? `${them.name} owes it to you. Tap when it is paid.` : `You owe it to ${them.name}.`}
                </Ink>
              </View>
              {g.d.paid ? (
                <Animated.View entering={down} style={[s.stamp, { borderColor: c.ink }]}>
                  <Ink kind="h3" color={c.ink}>
                    paid
                  </Ink>
                </Animated.View>
              ) : null}
            </Press>
          </Animated.View>
        );
      })}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  slips: { flexDirection: 'row', flexWrap: 'wrap', gap: 13, paddingVertical: 4 },
  slip: { paddingHorizontal: 15, paddingVertical: 9, borderRadius: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 24, flexWrap: 'wrap' },
  mid: { alignSelf: 'center' },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  owed: { paddingHorizontal: 22, gap: 12 },
  bill: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 3 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  words: { flex: 1, gap: 1 },
  stamp: { borderWidth: 2.4, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 2, transform: [{ rotate: '-9deg' }] },
});
