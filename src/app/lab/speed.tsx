/** Design lab: how fast can this phone paint the bay? It asks for every frame and counts. /lab/speed?h=22&density=2.25 */
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';

import { Ink } from '@/paper/kit';
import { PAPERS } from '@/paper/palette';
import { useSceneClock } from '@/scene/clock';
import { lightAt } from '@/scene/light';
import { World } from '@/scene/World';

export default function Speed() {
  const { h = '22', l = '21', fps = '120', still } = useLocalSearchParams<Record<string, string>>();
  const { width, height } = useWindowDimensions();
  const time = useSceneClock(undefined, still ? 0.01 : Number(fps));
  const zero = useSharedValue(0);
  const gap = useSharedValue(0.1);
  const tilt = useSharedValue({ x: 0, y: 0 });
  const pokes = useSharedValue(Array(16).fill(0));
  const count = useSharedValue({ n: 0, late: 0, worst: 0 });
  useFrameCallback((f) => {
    'worklet';
    const d = f.timeSincePreviousFrame ?? 16;
    const c = count.get();
    count.set({ n: c.n + 1, late: c.late + (d > 20 ? 1 : 0), worst: Math.max(c.worst, d) });
  });
  const [text, setText] = useState('measuring');
  useEffect(() => {
    let last = { n: 0, late: 0 };
    let at = Date.now();
    const t = setInterval(() => {
      const c = count.get();
      const s = (Date.now() - at) / 1000;
      const line = `${((c.n - last.n) / s).toFixed(0)} frames a second, ${c.late - last.late} late, worst ${c.worst.toFixed(0)} ms`;
      console.log('SPEED', line);
      setText(line);
      last = { n: c.n, late: c.late };
      at = Date.now();
      count.set({ ...c, worst: 0 });
    }, 2000);
    return () => clearInterval(t);
  }, [count]);
  return (
    <View style={{ flex: 1, backgroundColor: PAPERS.night.ground }}>
      <World width={width} height={Math.round(Math.min(height * 0.672, width * 1.5))} level={Number(l)} light={lightAt(Number(h), { rise: 6.2, set: 17.1 })} time={time} tilt={tilt} gap={gap} reachMe={zero} reachThem={zero} hopMe={zero} hopThem={zero} pokes={pokes}
        me={{ coat: 'cocoa', wear: 'scarf', dye: 'marina', eyes: 'dot', mouth: 'w', blush: 1 }} them={{ coat: 'honey', wear: 'bow', dye: 'cherry', eyes: 'happy', mouth: 'smile', blush: 2 }} />
      <Ink kind="h2" center color="#FFF1DA" style={{ marginTop: 40 }}>{text}</Ink>
    </View>
  );
}
