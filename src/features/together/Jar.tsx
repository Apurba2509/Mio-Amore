/** A jar of folded slips: why I love you. You fill it for each other, and draw one when you need it. */
import { memo, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';
import Svg, { G, Path, Rect } from 'react-native-svg';

import { store, useList, useMe, useSession, useThem } from '@/data';
import { buzz, feel } from '@/feel';
import { ago } from '@/lib/dates';
import { burst } from '@/paper/Burst';
import { LetterPaper, Shake } from '@/paper/forms';
import { Fibre, Ink, Label, Press, rest, Stitched, usePaper } from '@/paper/kit';
import { sheet, slip } from '@/paper/Over';
import { Portrait } from '@/paper/portrait';
import { SPRING } from '@/theme';

const COLOURS = ['#C62A44', '#F0C258', '#6E9468', '#3F78A0', '#EFA3A0', '#FFF6E6', '#D9765A'];
/** Slips fall where they fall, but always in the same place. */
const HEAP = Array.from({ length: 60 }, (_, i) => {
  const y = 153 - Math.floor(i / 6) * 10 - ((i * 13) % 5);
  return { x: 38 + ((i * 31) % 75), y, r: ((i * 53) % 120) - 60, c: COLOURS[(i * 5) % COLOURS.length] };
});

const JarPicture = memo(function JarPicture({ n }: { n: number }) {
  return (
    <Svg width={150} height={172} viewBox="0 0 150 172">
      <Path d="M22 160C22 166 40 169 75 169S128 166 128 160Z" fill="rgba(30,12,10,0.22)" />
      <Path d="M36 28H114C112 38 126 42 126 58V148C126 160 118 164 106 164H44C32 164 24 160 24 148V58C24 42 38 38 36 28Z" fill="#DDEBE8" fillOpacity={0.2} />
      {HEAP.slice(0, Math.min(HEAP.length, n)).map((h, i) => (
        <G key={i} transform={`translate(${h.x} ${h.y}) rotate(${h.r})`}>
          <Rect x={-9} y={-5} width={18} height={10} rx={1.4} fill={h.c} />
          <Path d="M0 -5V5" stroke="#3A1A14" strokeOpacity={0.22} strokeWidth={1.2} />
        </G>
      ))}
      <Path d="M36 28H114C112 38 126 42 126 58V148C126 160 118 164 106 164H44C32 164 24 160 24 148V58C24 42 38 38 36 28Z" fill="none" stroke="#BFD6D6" strokeWidth={2.4} />
      <Path d="M34 62C32 90 33 120 34 146" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={4.4} strokeLinecap="round" />
      <Path d="M31 14C31 10 40 8 75 8S119 10 119 14V28H31Z" fill="#C2374F" />
      <Path d="M31 22C50 26 100 26 119 22" stroke="#8E2036" strokeWidth={1.6} fill="none" strokeDasharray="4 3" />
      <Path d="M116 30C124 36 122 46 132 52M118 30C128 30 130 38 140 36" stroke="#D4566A" strokeWidth={2} fill="none" strokeLinecap="round" />
    </Svg>
  );
});

function WriteReason() {
  const them = useThem();
  const [text, setText] = useState('');
  const [n, setN] = useState(0);
  return (
    <View style={s.sheet}>
      <Ink kind="h1">Why {them.name}?</Ink>
      <Shake n={n}>
        <LetterPaper value={text} onChange={setText} placeholder="because you" autoFocus max={280} />
      </Shake>
      <Label
        title="Into the jar"
        style={s.middle}
        onPress={() => {
          if (!text.trim()) {
            feel.oops();
            return setN(n + 1);
          }
          store.put('reason', { text: text.trim() });
          feel.paper();
          sheet.close();
          burst({ kind: 'sparkles', n: 12 });
        }}
      />
    </View>
  );
}

function OneReason({ id }: { id: string }) {
  const t = usePaper();
  const { uid } = useSession();
  const [me, them] = [useMe(), useThem()];
  const all = useList('reason');
  const [now, setNow] = useState(id);
  const r = all.find((x) => x.id === now);
  const theirs = all.filter((x) => x.by !== uid && !/^demo-reason-/.test(x.id));
  if (!r) return null;
  const by = r.by === uid ? me : them;
  return (
    <View style={s.sheet}>
      <Animated.View key={now} entering={ZoomIn.springify().mass(0.9).damping(14).stiffness(170)} style={[s.slip, { backgroundColor: t.cream.bg }, rest(t, 3)]}>
        <View style={s.under}>
          <Fibre card strength={0.8} />
        </View>
        <Ink kind="handBig" center color={t.cream.ink}>
          {r.d.text}
        </Ink>
        <View style={s.from}>
          <Portrait cast={{ ...by.look, eyes: 'hearts', mouth: 'w', blush: 2 }} size={56} />
          <Ink kind="tiny" color="#94766B">
            {by.name}, {ago(r.at)}
          </Ink>
        </View>
      </Animated.View>
      {theirs.length > 1 ? (
        <Stitched
          title="Another one"
          style={s.middle}
          onPress={() => {
            const rest_ = theirs.filter((x) => x.id !== now);
            feel.paper();
            setNow(rest_[Math.floor(Math.random() * rest_.length)].id);
          }}
        />
      ) : null}
    </View>
  );
}

export const Jar = memo(function Jar() {
  const { uid } = useSession();
  const them = useThem();
  const all = useList('reason');
  const written = useMemo(() => all.filter((r) => !/^demo-reason-/.test(r.id)), [all]);
  const theirs = written.filter((r) => r.by !== uid);
  const mine = written.length - theirs.length;
  const shake = useSharedValue(0);
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${shake.get()}deg` }] }));
  const draw = () => {
    if (!theirs.length) return slip({ keep: 'heart', title: 'Still empty on that side', body: `${them.name} has not put anything in yet.` });
    buzz('medium');
    shake.set(withSequence(withTiming(-7, { duration: 70 }), withRepeat(withSequence(withTiming(6, { duration: 90 }), withTiming(-5, { duration: 90 })), 3), withSpring(0, SPRING.bouncy)));
    setTimeout(() => {
      feel.paper();
      sheet.open(<OneReason id={theirs[Math.floor(Math.random() * theirs.length)].id} />);
    }, 620);
  };
  return (
    <View style={s.jar}>
      <Press label="Draw a slip from the jar" onPress={draw}>
        <Animated.View style={[a, s.stand]}>
          <JarPicture n={written.length} />
        </Animated.View>
      </Press>
      <View style={s.words}>
        <Ink kind="h2">Why I love you</Ink>
        <Ink soft>{theirs.length ? `${theirs.length === 1 ? 'One slip' : `${theirs.length} slips`} from ${them.name}. Shake the jar and one falls out.` : `Fill it for each other. A bad day needs exactly one.`}</Ink>
        <Stitched title={mine ? 'Add another' : 'Write the first'} onPress={() => sheet.open(<WriteReason />)} />
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  jar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18 },
  stand: { transformOrigin: 'bottom' },
  words: { flex: 1, gap: 7 },
  sheet: { gap: 18, paddingBottom: 16 },
  middle: { alignSelf: 'center' },
  slip: { padding: 26, borderRadius: 2, gap: 16, minHeight: 190, justifyContent: 'center' },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  from: { alignItems: 'center', gap: 2 },
});
