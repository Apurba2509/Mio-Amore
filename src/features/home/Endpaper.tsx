/**
 * The last page of the book. The couple's own marbled paper, with their name
 * plate pasted on. Scrolling draws the combs through the ink; scrolling back
 * lets it run together again.
 *
 * Whoever is alone has a paper of their own, in their own colour. No second name
 * and no "since" may stand on it: there is nobody to count with.
 */
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { Extrapolation, interpolate, type SharedValue, useDerivedValue, useSharedValue, withSpring } from 'react-native-reanimated';

import type { Someone } from '@/data';
import { longDate } from '@/lib/dates';
import { Ink, usePaper } from '@/paper/kit';
import { Marble } from '@/paper/Marble';
import { Plate } from '@/paper/Plate';
import { inksOf } from '@/paper/recipe';

const SCALE = 100;
export const ENDPAPER_H = 250;

export const Endpaper = memo(function Endpaper({ width, below, seed, me, them, since, left }: { width: number; /** Height of whatever covers the bottom. */ below: number; seed: string; me: Someone; them: Someone; since: string; /** How much of the page is still to be scrolled. */ left: SharedValue<number> }) {
  const t = usePaper();
  const h = ENDPAPER_H + below;
  const made = useDerivedValue(() => interpolate(left.get(), [ENDPAPER_H * 0.95, 16], [0.30, 1], Extrapolation.CLAMP));
  const finger = useSharedValue([0, 0, 5, 0]);
  const stir = usePanGesture({
    activeOffsetX: [-8, 8],
    failOffsetY: [-12, 12],
    onUpdate: (e) => {
      'worklet';
      finger.set([(e.x - e.translationX * 0.35 - width / 2) / SCALE, (e.y - h / 2) / SCALE, 4, (e.translationX / SCALE) * 2.4]);
    },
    onFinalize: () => {
      'worklet';
      const [x, y, z, w] = finger.get();
      if (w) finger.set(withSpring([x, y, z, 0], { damping: 13, stiffness: 34, mass: 1.2 }));
    },
  });
  const [one, other] = inksOf(me, them.here ? them : me);
  const w = Math.min(width - 76, 300);
  const ph = 146;
  return (
    <View style={{ width, height: h }} accessible accessibilityRole="image" accessibilityLabel={them.here ? `${me.name} and ${them.name}, since ${longDate(since)}. Marbled paper that only the two of you have.` : `${me.name}. Marbled paper in one colour, that nobody else has.`}>
      <GestureDetector gesture={stir}>
        <View>
          <Marble seed={seed} mine={one} theirs={other} width={width} height={h} made={made} finger={finger} scale={SCALE} />
        </View>
      </GestureDetector>
      {/* The page above lies on this one. */}
      <View style={[s.fold, { boxShadow: `0px 3px 12px 2px rgba(${t.shade},${t.night ? 0.7 : 0.4})`, backgroundColor: t.ground }]} />
      <Plate width={w} height={ph} style={[s.plate, { left: (width - w) / 2, top: (ENDPAPER_H - ph) / 2 + 4 }]}>
        <Ink kind="h2" color={t.cream.ink} numberOfLines={1} adjustsFontSizeToFit style={s.names}>
          {them.here ? `${me.name} & ${them.name}` : me.name}
        </Ink>
        <Ink kind="small" color={t.cream.ink} style={s.since}>
          {them.here ? `since ${longDate(since)}` : 'one colour so far'}
        </Ink>
        <Ink kind="handSmall" color="#8E2036" style={s.note}>
          nobody else has this paper
        </Ink>
      </Plate>
    </View>
  );
});

const s = StyleSheet.create({
  fold: { position: 'absolute', left: -12, right: -12, top: -10, height: 10, pointerEvents: 'none' },
  plate: { position: 'absolute', pointerEvents: 'none' },
  names: { marginTop: 3 },
  since: { opacity: 0.75, marginTop: 1 },
  note: { marginTop: 5 },
});
