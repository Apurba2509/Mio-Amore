/** Holding a message lifts it off the page: put something on it, answer it, keep it, or take it back. */
import * as Clipboard from 'expo-clipboard';
import { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { buzz, feel } from '@/feel';
import { Fibre, Ink, Keep, rest, usePaper } from '@/paper/kit';
import { ask, slip } from '@/paper/Over';
import { Portrait } from '@/paper/portrait';
import { SPRING } from '@/theme';

import { REACTS } from './look';
import { reactTo, takeBack } from './send';
import { SlipBody, type SlipProps } from './Slip';

export interface Holding extends Omit<SlipProps, 'onHold' | 'onLove' | 'onAnswer' | 'onQuote'> {
  at: { x: number; y: number; w: number; h: number };
}
const [STRIP, LINE] = [64, 46];

export function Menu({ holding, onClose, onAnswer }: { holding: Holding; onClose: () => void; onAnswer: (row: SlipProps['row']) => void }) {
  const t = usePaper();
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const { row, at, me } = holding;
  const { d } = row.m;
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withSpring(1, SPRING.gentle));
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose, p]);

  const lines: { title: string; onPress: () => void; danger?: boolean }[] = [
    ...(row.m.me ? [] : [{ title: 'Answer', onPress: () => onAnswer(row) }]),
    ...(d.text && d.t !== 'photo' ? [{ title: 'Copy the words', onPress: () => { void Clipboard.setStringAsync(d.text!).catch(() => {}); slip({ keep: 'letter', title: 'Copied' }); } }] : []),
    ...(row.mine ? [{ title: row.m.me ? 'Do not send it' : 'Take it back', danger: true, onPress: async () => {
      if (await ask({ title: row.m.me ? 'Never send this?' : 'Take it back?', body: row.m.me ? undefined : 'It disappears from both phones.', yes: row.m.me ? 'Throw it away' : 'Take it back', no: 'Leave it' })) {
        feel.paper();
        takeBack(row.id);
      }
    } }] : []),
  ];
  // It moves only as far as it must, so there is room for everything around it.
  const under = lines.length * LINE + 26;
  const tall = Math.min(Math.ceil(at.h) + 2, height * 0.44);
  // A hair wider than what was measured. Exactly as wide, rounding may push the last word onto a line nobody sees.
  const wide = Math.ceil(at.w) + 2;
  const top = Math.max(inset.top + STRIP + 24, Math.min(at.y, height - inset.bottom - tall - under - 24));
  const shade = useAnimatedStyle(() => ({ opacity: p.get() }));
  const body = useAnimatedStyle(() => ({ transform: [{ translateY: at.y + (top - at.y) * p.get() }, { scale: 1 + 0.02 * p.get() }] }));
  const strip = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ translateY: 14 * (1 - p.get()) }, { scale: 0.86 + 0.14 * p.get() }] }));
  const list = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ translateY: -12 * (1 - p.get()) }] }));
  const side = row.mine ? { right: 14 } : { left: 14 };
  const mine = row.reacts.find((r) => r.by === me.uid)?.e;
  return (
    <View style={[StyleSheet.absoluteFill, s.over]} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, s.shade, shade]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>
      <Animated.View style={[s.body, { left: row.mine ? at.x + at.w - wide : at.x, width: wide, maxHeight: tall, transformOrigin: row.mine ? 'right' : 'left' }, body]}>
        <SlipBody {...holding} />
      </Animated.View>
      {row.m.me ? null : (
        <Animated.View style={[s.strip, side, { top: top - STRIP - 14, backgroundColor: t.cream.bg, transformOrigin: row.mine ? 'bottom right' : 'bottom left' }, rest(t, 2), strip]}>
          <View style={s.under}>
            <Fibre card strength={0.8} />
          </View>
          {REACTS.map((r, i) => (
            <Pop key={r.id} i={i} on={mine === r.id} label={r.says} onPress={() => {
              if (reactTo(row.id, r.id)) feel.pop();
              else feel.tick();
              onClose();
            }}>
              {r.keep ? <Keep name={r.keep} size={50} /> : <Portrait cast={{ ...me.look, ...r.face! }} size={43} crop="face" />}
            </Pop>
          ))}
        </Animated.View>
      )}
      <Animated.View style={[s.list, side, { top: top + tall + 14, width: Math.min(230, width - 28), backgroundColor: t.cream.bg }, rest(t, 2), list]}>
        <View style={s.under}>
          <Fibre card strength={0.8} />
        </View>
        {lines.map((l, i) => (
          <Pressable key={l.title} accessibilityRole="button" onPressIn={() => buzz('tick')} onPress={() => { onClose(); l.onPress(); }} style={({ pressed }) => [s.line, i > 0 && { borderTopWidth: 1, borderTopColor: t.cream.line }, pressed && { backgroundColor: 'rgba(120,70,50,0.10)' }]}>
            <Ink kind="bold" color={l.danger ? '#8E2036' : t.cream.ink}>
              {l.title}
            </Ink>
          </Pressable>
        ))}
      </Animated.View>
    </View>
  );
}

function Pop({ i, on, label, onPress, children }: { i: number; on: boolean; label: string; onPress: () => void; children: React.ReactNode }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(40 + i * 28, withSpring(1, { mass: 0.6, damping: 9, stiffness: 240 })));
  }, [i, p]);
  const down = useSharedValue(0);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: (on ? -5 : 0) - 8 * down.get() }, { scale: p.get() * (1 + 0.24 * down.get()) }] }));
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} onPressIn={() => { buzz('light'); down.set(withTiming(1, { duration: 90 })); }} onPressOut={() => down.set(withSpring(0, SPRING.bouncy))} style={s.pop}>
      <Animated.View style={a}>{children}</Animated.View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  over: { zIndex: 9 },
  shade: { backgroundColor: 'rgba(28,14,12,0.62)' },
  body: { position: 'absolute', top: 0, pointerEvents: 'none', overflow: 'visible' },
  strip: { position: 'absolute', height: STRIP, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, borderRadius: 3 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  pop: { width: 53, height: STRIP, alignItems: 'center', justifyContent: 'center' },
  list: { position: 'absolute', borderRadius: 3, paddingVertical: 4 },
  line: { height: LINE, justifyContent: 'center', paddingHorizontal: 18 },
});
