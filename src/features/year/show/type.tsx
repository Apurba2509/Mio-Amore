/** Letters that move: words that come up from behind their line, digits that roll, handwriting that is being written. */
import { useState } from 'react';
import { StyleSheet, type TextStyle, View } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedStyle } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Ink } from '@/paper/kit';
import { TYPE, type TypeKind } from '@/theme';

import { type Clock, outExpo, useSeg } from './time';

function Word({ t, at, text, kind, color, type, high }: { t: Clock; at: number; text: string; kind: TypeKind; color: string; type?: TextStyle; high: number }) {
  const u = useSeg(t, at, 0.85);
  const a = useAnimatedStyle(() => {
    const p = outExpo(u.get());
    return { opacity: p > 0.01 ? 1 : 0, transform: [{ translateY: (1 - p) * high * 1.05 }, { rotate: `${(1 - p) * 6}deg` }] };
  });
  return (
    <View style={s.mask}>
      <Animated.View style={a}>
        <Ink kind={kind} color={color} style={type} maxFontSizeMultiplier={1.1}>
          {text}
        </Ink>
      </Animated.View>
    </View>
  );
}

const SIDE = { left: 'flex-start', center: 'center', right: 'flex-end' } as const;
export type Side = keyof typeof SIDE;

/** Every word comes up from behind the line it stands on, one after the other. `\n` begins a new line. */
export function Words({ t, at, children, kind = 'h1', color, size, gap = 0.055, side = 'center', style }: { t: Clock; at: number; children: string; kind?: TypeKind; color: string; /** Larger or smaller than usual. */ size?: number; gap?: number; side?: Side; style?: object }) {
  const base = TYPE[kind];
  const k = size ? size / base.fontSize! : 1;
  const type = size ? { fontSize: size, lineHeight: base.lineHeight! * k } : undefined;
  const high = base.lineHeight! * k;
  let n = 0;
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={children.replaceAll('\n', ' ')} style={style}>
      {children.split('\n').map((line, r) => (
        <View key={r} style={[s.line, { columnGap: high * 0.2, justifyContent: SIDE[side] }]}>
          {line.split(' ').map((w, i) => <Word key={i} t={t} at={at + n++ * gap} text={w} kind={kind} color={color} type={type} high={high} />)}
        </View>
      ))}
    </View>
  );
}

function Digit({ t, at, d, turns, dur, type, color }: { t: Clock; at: number; d: number; turns: number; dur: number; type: TextStyle; color: string }) {
  const h = type.lineHeight!;
  const all = turns * 10 + d;
  const u = useSeg(t, at, dur);
  const roll = useAnimatedStyle(() => ({ transform: [{ translateY: -all * h * outExpo(u.get()) }] }));
  return (
    <View style={{ height: h, overflow: 'hidden' }}>
      {/* The one it stops at says how wide the place is. */}
      <Ink kind="huge" style={[type, s.hidden]} maxFontSizeMultiplier={1}>
        {d}
      </Ink>
      <Animated.View style={[s.strip, roll]}>
        {Array.from({ length: all + 1 }, (_, i) => (
          <Ink key={i} kind="huge" color={color} center style={type} maxFontSizeMultiplier={1}>
            {i % 10}
          </Ink>
        ))}
      </Animated.View>
    </View>
  );
}

/** A number that rolls into place like on an old till, the last digit longest. */
export function Rolling({ t, at, n, size, color, dur = 1.7, w, side = 'center' }: { t: Clock; at: number; n: number; size: number; color: string; dur?: number; /** It gets smaller if it does not fit. */ w: number; side?: Side }) {
  const text = n.toLocaleString('en');
  const fit = Math.min(size, w / (text.length * 0.56));
  const type = { fontSize: fit, lineHeight: fit * 1.12, letterSpacing: 0 };
  let k = 0;
  const digits = text.replace(/\D/g, '').length;
  // Before its time nothing stands there, not even a row of zeros.
  const comes = useSeg(t, at, 0.16);
  const there = useAnimatedStyle(() => ({ opacity: comes.get() }));
  return (
    <Animated.View accessible accessibilityRole="text" accessibilityLabel={text} style={[s.number, { alignSelf: SIDE[side] }, there]}>
      {[...text].map((c, i) => {
        if (!/\d/.test(c)) return <Ink key={i} kind="huge" color={color} style={type} maxFontSizeMultiplier={1}>{c}</Ink>;
        const from = k++;
        return <Digit key={i} t={t} at={at + from * 0.07} d={Number(c)} turns={from === 0 && digits > 1 ? 0 : 1} dur={dur + from * 0.16} type={type} color={color} />;
      })}
    </Animated.View>
  );
}

/** Written letter by letter, whatever alphabet it is. The place it needs is there from the beginning. */
export function Written({ t, at, children, color, size, per = 0.036, style }: { t: Clock; at: number; children: string; color: string; size: number; /** Seconds for a letter. */ per?: number; style?: object }) {
  const all = [...children];
  const [n, setN] = useState(0);
  useAnimatedReaction(() => {
    const x = t.get() - at;
    return x <= 0 ? 0 : Math.min(all.length, Math.ceil(x / per));
  }, (now, was) => {
    if (now !== was) scheduleOnRN(setN, now);
  });
  const type = { fontSize: size, lineHeight: size * 1.36 };
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={children} style={style}>
      <Ink kind="handBig" center style={[type, s.hidden]}>
        {children}
      </Ink>
      {/* What is still to come lies there already, but cannot be seen: so no word jumps to the next line. */}
      <Ink kind="handBig" center color={color} style={[type, s.over]}>
        {all.slice(0, n).join('')}
        <Ink kind="handBig" color="transparent" style={type}>
          {all.slice(n).join('')}
        </Ink>
      </Ink>
    </View>
  );
}

const s = StyleSheet.create({
  // A little room below, so that a "g" keeps its tail.
  mask: { overflow: 'hidden', paddingBottom: 5, marginBottom: -5, paddingHorizontal: 1 },
  line: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 0 },
  hidden: { opacity: 0 },
  strip: { position: 'absolute', left: -20, right: -20, top: 0 },
  number: { flexDirection: 'row' },
  over: { position: 'absolute', left: 0, right: 0, top: 0 },
});
