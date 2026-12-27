/**
 * How far my words have come, as everybody knows it from other apps: one tick is on its way, two have
 * arrived, blue is read. Drawn by hand with a fine pen, and when something happens while you watch,
 * the pen really draws it.
 */
import { memo, useEffect, useState } from 'react';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { type Way, WAYS } from '@/data/receipts';
import { usePaper } from '@/paper/kit';

const W = 20;
const H = 13;
const FIRST = 'M1.3 7.1C2.5 7.9 3.6 9.2 4.5 10.9C6.1 7 8.5 3.9 11.8 1.9';
/** The second one hides behind the first, so of its short leg only the end can be seen. */
const SECOND = 'M7.9 9.3C8.3 9.8 8.7 10.3 9 10.9C10.7 7 13.2 3.9 16.7 1.7';
/** Longer than either. */
const LONG = 17;
const WATCH = 'M6.3 2.1C3.6 2 1.9 4 2 6.6C2.1 9.2 3.9 11 6.5 10.9C9.1 10.8 10.9 9 10.8 6.4C10.7 3.8 8.9 2.2 6 2.3M6.4 4.4L6.4 6.7L8.1 7.7';

export const WAY_WORDS: Record<Way, string> = { waiting: 'not sent yet', sent: 'sent', got: 'delivered', read: 'read' };

const Pen = Animated.createAnimatedComponent(Path);
/** One stroke, drawn before your eyes. */
function Stroke({ d, color, after = 0 }: { d: string; color: string; after?: number }) {
  const p = useSharedValue(LONG);
  useEffect(() => {
    p.set(withDelay(after, withTiming(0, { duration: 210, easing: Easing.out(Easing.quad) })));
  }, [after, p]);
  const a = useAnimatedProps(() => ({ strokeDashoffset: p.get() }));
  return <Pen d={d} stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={LONG} animatedProps={a} />;
}
const Still = ({ d, color }: { d: string; color: string }) => <Path d={d} stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" fill="none" />;

/** Most of what I write is away before anybody could read a clock, so it only shows up when it takes longer than this. */
const PATIENCE = 700;
/** Not with one of the ready-made `entering` animations: those hold on to the place where a row was before the list moved it. */
function Watch({ at, color }: { at: number; color: string }) {
  const [wait] = useState(() => Math.max(0, Math.min(PATIENCE, at + PATIENCE - Date.now())));
  const seen = useSharedValue(wait ? 0 : 1);
  useEffect(() => {
    if (wait) seen.set(withDelay(wait, withTiming(1, { duration: 200 })));
  }, [seen, wait]);
  const a = useAnimatedStyle(() => ({ opacity: seen.get() }));
  return (
    <Animated.View style={a}>
      <Svg width={W} height={H}>
        <Path d={WATCH} stroke={color} strokeWidth={1.35} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </Animated.View>
  );
}

/** `at`: when it was written. */
export const Ticks = memo(function Ticks({ id, at, way }: { id: string; at: number; way: Way }) {
  const t = usePaper();
  const calm = useReducedMotion();
  // The list uses its rows again for other messages. Only what happens to the same one is drawn.
  const [last, setLast] = useState<{ id: string; way: Way; from?: Way }>({ id, way });
  if (last.id !== id || last.way !== way) setLast({ id, way, from: last.id === id && WAYS.indexOf(way) > WAYS.indexOf(last.way) ? last.way : undefined });
  const from = calm || last.id !== id ? undefined : last.from;
  if (way === 'waiting') return <Watch key={id} at={at} color={t.faint} />;
  const two = way !== 'sent';
  return (
    <Svg width={W} height={H}>
      {from === 'waiting' ? <Stroke key="1" d={FIRST} color={t.faint} /> : <Still key="1" d={FIRST} color={way === 'read' && !from ? t.read : t.faint} />}
      {two ? from === 'waiting' || from === 'sent' ? <Stroke key="2" d={SECOND} color={t.faint} after={from === 'waiting' ? 150 : 0} /> : <Still key="2" d={SECOND} color={way === 'read' && !from ? t.read : t.faint} /> : null}
      {way === 'read' && from ? <Stroke key="3" d={FIRST} color={t.read} after={from === 'got' ? 0 : 320} /> : null}
      {way === 'read' && from ? <Stroke key="4" d={SECOND} color={t.read} after={from === 'got' ? 130 : 450} /> : null}
    </Svg>
  );
});
