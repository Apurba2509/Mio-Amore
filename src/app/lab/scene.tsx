/** Design lab: the scene at any hour, with anybody in it. /lab/scene?h=18&l=21&hold=1&me=rose.flower.cherry&them=sky.sailor.marina */
import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import type { Look } from '@/data/look';
import { useSceneClock } from '@/scene/clock';
import { lightAt } from '@/scene/light';
import { useTilt } from '@/scene/tilt';
import { World } from '@/scene/World';

export default function SceneLab() {
  const { h = '18', l = '21', hold, solo, far, sensor, me = 'cocoa.scarf.marina', them = 'honey.bow.cherry' } = useLocalSearchParams<Record<string, string>>();
  const { width, height } = useWindowDimensions();
  const time = useSceneClock();
  const on = hold ? 1 : 0;
  const gap = useSharedValue(far ? Number(far) : 0.03);
  const reach = useSharedValue(on);
  useEffect(() => reach.set(on), [on, reach]);
  const zero = useSharedValue(0);
  const real = useTilt(!!sensor);
  const none = useSharedValue({ x: 0, y: 0 });
  const tilt = sensor ? real : none;
  const pokes = useSharedValue(Array(16).fill(0));
  const dressed = (v: string) => {
    const [coat, wear, dye] = v.split('.');
    return { coat, wear, dye } as Look;
  };
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <World width={width} height={Math.min(height, width * 1.5)} level={Number(l)} light={lightAt(Number(h), { rise: 6.2, set: 17.1 })} time={time} tilt={tilt} gap={gap} reachMe={reach} reachThem={reach} hopMe={zero} hopThem={zero} pokes={pokes}
        me={{ ...dressed(me), eyes: 'dot', mouth: 'w', blush: 1 }} them={solo ? undefined : { ...dressed(them), eyes: hold ? 'happy' : 'dot', mouth: hold ? 'smile' : 'w', blush: 2 }} />
    </View>
  );
}
