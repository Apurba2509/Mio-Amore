/** Seven questions, each asked twice: what about you, and what about them? */
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInRight, FadeOutLeft } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { EITHER } from '@/content/games';
import { feel } from '@/feel';
import { Fibre, Ink, Press, rest, usePaper } from '@/paper/kit';
import { Portrait } from '@/paper/portrait';

import { KNOW, type Known, knows, shuffled } from '../rules';
import type { Playing } from '../useGame';

function Tag({ title, on, tone, tilt, onPress }: { title: string; on: boolean; tone: 'butter' | 'marina'; tilt: number; onPress: () => void }) {
  const t = usePaper();
  return (
    <View style={s.half}>
      <Press label={title} tilt={tilt} onPress={onPress} style={[s.tag, { backgroundColor: t[tone].bg, opacity: on ? 1 : 0.92 }, rest(t, on ? 2 : 1), on && { transform: [{ translateY: -5 }] }]}>
        <View style={s.under}>
          <Fibre card strength={0.8} />
        </View>
        <Ink kind="h2" center color={t[tone].ink}>
          {title}
        </Ink>
      </Press>
    </View>
  );
}

export function KnowBoard({ p }: { p: Playing }) {
  const t = usePaper();
  const { game, moves, uid, me, them, play, end } = p;
  const list = useMemo(() => shuffled(EITHER.map((_, i) => i), game?.d.setup.seed ?? 1).slice(0, KNOW), [game?.d.setup.seed]);
  const [mine, setMine] = useState<Known>({ me: [], you: [] });
  const done = moves.find((m) => m.by === uid)?.d.v as Known | undefined;
  const other = moves.find((m) => m.by !== uid)?.d.v as Known | undefined;
  if (!game) return null;
  if (!done) {
    const i = mine.you.length;
    const about = mine.me.length === i ? 'me' : 'you';
    const [a, b] = EITHER[list[i]];
    const pick = (v: 0 | 1) => {
      feel.tap();
      const next: Known = about === 'me' ? { ...mine, me: [...mine.me, v] } : { ...mine, you: [...mine.you, v] };
      setMine(next);
      if (next.you.length === KNOW) {
        play(next, true);
        feel.send();
        if (other) end({});
      }
    };
    return (
      <View style={s.all}>
        <Ink kind="label" faint center>
          {i + 1} of {KNOW}
        </Ink>
        <Animated.View key={`${i}${about}`} entering={FadeInRight.duration(240)} exiting={FadeOutLeft.duration(170)} style={s.ask}>
          <Portrait cast={{ ...(about === 'me' ? me : them).look, eyes: about === 'me' ? 'happy' : 'side', mouth: 'w', blush: 1 }} size={120} />
          <Ink kind="h1" center>
            {about === 'me' ? 'What about you?' : `And ${them.name}?`}
          </Ink>
          <View style={s.two}>
            <Tag title={a} on={false} tone="butter" tilt={-1.4} onPress={() => pick(0)} />
            <Tag title={b} on={false} tone="marina" tilt={1.4} onPress={() => pick(1)} />
          </View>
          <Ink soft center>
            {about === 'me' ? 'Say it as it is.' : `What would ${them.name} say?`}
          </Ink>
        </Animated.View>
      </View>
    );
  }
  if (!other) return <Ink soft center style={s.wait}>Yours are in. As soon as {them.name} has answered, you both see how well you know each other.</Ink>;
  const [iKnow, theyKnow] = [knows(done, other), knows(other, done)];
  const say = (n: number) => (n === KNOW ? 'all of it' : n >= 5 ? `${n} of ${KNOW}. Very well` : n >= 3 ? `${n} of ${KNOW}. Room to talk` : `${n} of ${KNOW}. So much left to find out`);
  return (
    <View style={s.all}>
      <Ink kind="h2" center>
        You know {them.name}: {say(iKnow)}
      </Ink>
      <Ink kind="h3" center soft>
        {them.name} knows you: {say(theyKnow)}
      </Ink>
      {list.map((q, i) => (
        <View key={q} style={[s.line, { borderBottomColor: t.line }]}>
          <Row who={them.name} said={EITHER[q][other.me[i]]} ok={done.you[i] === other.me[i]} />
          <Row who="You" said={EITHER[q][done.me[i]]} ok={other.you[i] === done.me[i]} />
        </View>
      ))}
    </View>
  );
}

function Row({ who, said, ok }: { who: string; said: string; ok: boolean }) {
  const t = usePaper();
  return (
    <View style={s.row}>
      <Svg width={20} height={18}>
        <Path d={ok ? 'M3 9.4C5 11.2 6.6 13 8 15.4C10.4 10 13.6 5.6 17.6 2.6' : 'M4 4C8 7.6 12 11.4 16 15M15.6 3.6C12 7.4 8 11 4.2 15'} stroke={ok ? (t.night ? '#A9C490' : '#5F7A4B') : t.faint} strokeWidth={2.6} strokeLinecap="round" fill="none" />
      </Svg>
      <Ink kind="small" soft>
        {who}
      </Ink>
      <Ink kind="bold">{said}</Ink>
    </View>
  );
}

const s = StyleSheet.create({
  all: { gap: 12, paddingTop: 6 },
  ask: { alignItems: 'center', gap: 14 },
  // As wide as the page: these two are what the whole screen is about.
  two: { flexDirection: 'row', gap: 16, alignSelf: 'stretch', paddingTop: 4 },
  half: { flex: 1 },
  tag: { minHeight: 168, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, borderRadius: 3 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  wait: { paddingVertical: 60, paddingHorizontal: 20 },
  line: { borderBottomWidth: 1, paddingVertical: 8, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
