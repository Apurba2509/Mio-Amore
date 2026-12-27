/**
 * Design lab: does the bay stay visible while a second canvas moves over it?
 * /lab/flicker?sea=plain|world&over=none|view|circle|picture|image|hearts
 */
import { Canvas, Circle, createPicture, Fill, Image, Picture, Skia, useImage } from '@shopify/react-native-skia';
import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';

import { burst } from '@/paper/Burst';
import { KEEP } from '@/paper/keep';
import { Ink } from '@/paper/kit';
import { PAPERS } from '@/paper/palette';
import { useSceneClock } from '@/scene/clock';
import { lightAt } from '@/scene/light';
import { World } from '@/scene/World';

const ME = { coat: 'cocoa', wear: 'none', dye: 'marina', eyes: 'dot', mouth: 'w', blush: 1 } as const;

export default function Flicker() {
  const { sea = 'world', over = 'none' } = useLocalSearchParams<Record<string, string>>();
  const { width, height } = useWindowDimensions();
  const slow = useSceneClock();
  const fast = useSceneClock(undefined, 120);
  const zero = useSharedValue(0);
  const gap = useSharedValue(0.1);
  const tilt = useSharedValue({ x: 0, y: 0 });
  const pokes = useSharedValue<number[]>(Array(16).fill(0));
  const cx = useDerivedValue(() => width / 2 + Math.sin(slow.get() * 2) * width * 0.3);
  const cy = useDerivedValue(() => 300 + Math.sin(fast.get() * 3) * 120);
  const fly = useAnimatedStyle(() => ({ transform: [{ translateX: width / 2 + Math.cos(fast.get() * 3) * 100 }, { translateY: 300 + Math.sin(fast.get() * 3) * 100 }] }));
  const heart = useImage(KEEP.heart.day);
  const picture = useDerivedValue(() => {
    const y = cy.get();
    return createPicture((canvas) => {
      const paint = Skia.Paint();
      paint.setColor(Skia.Color('#C62A44'));
      canvas.drawCircle(width / 2, y, 40, paint);
    });
  });
  useEffect(() => {
    if (over !== 'hearts') return;
    const t = setInterval(() => burst({ kind: 'hearts', x: width / 2, y: 320, n: 9 }), 900);
    return () => clearInterval(t);
  }, [over, width]);
  const h = Math.round(height * 0.6);
  return (
    <View style={{ flex: 1, backgroundColor: '#211718' }}>
      {sea === 'plain' ? (
        <Canvas opaque style={{ width, height: h }}>
          <Fill color="#2E7F92" />
          <Circle cx={cx} cy={200} r={60} color="#FFE28A" />
        </Canvas>
      ) : (
        <World width={width} height={h} level={13} light={NIGHT} time={slow} tilt={tilt} me={ME} them={ME} gap={gap} reachMe={zero} reachThem={zero} hopMe={zero} hopThem={zero} pokes={pokes} page={PAGE} />
      )}
      <Ink>
        {sea} · {over}
      </Ink>
      {over === 'view' ? <Animated.View style={[{ position: 'absolute', width: 60, height: 60, backgroundColor: '#C62A44' }, fly]} /> : null}
      {['circle', 'picture', 'image'].includes(over) ? (
        <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
          <Canvas style={{ flex: 1 }}>
            {over === 'circle' ? <Circle cx={width / 2} cy={cy} r={40} color="#C62A44" /> : null}
            {over === 'picture' ? <Picture picture={picture} /> : null}
            {over === 'image' ? <Image image={heart} x={width / 2 - 40} y={cy} width={80} height={80} /> : null}
          </Canvas>
        </View>
      ) : null}
    </View>
  );
}
const NIGHT = lightAt(22, { rise: 6.2, set: 17.1 });
const PAGE = { ground: PAPERS.night.ground, fibre: require('#/assets/paper/album.png'), night: true };
