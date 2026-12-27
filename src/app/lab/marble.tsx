/** Design lab: marbled papers for made-up couples. /lab/marble?made=1 */
import { useLocalSearchParams } from 'expo-router';
import { ScrollView, useWindowDimensions } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import type { Dye } from '@/data/look';
import { Marble } from '@/paper/Marble';

const PAIRS: [string, Dye, Dye][] = [['demo', 'marina', 'cherry'], ['luca-and-mia', 'basil', 'blush'], ['k7f3q', 'ink', 'butter'], ['9hx2m', 'cherry', 'cherry']];

export default function MarbleLab() {
  const { made = '1' } = useLocalSearchParams<{ made?: string }>();
  const { width } = useWindowDimensions();
  const m = useSharedValue(Number(made));
  return (
    <ScrollView contentContainerStyle={{ gap: 14, paddingVertical: 14 }}>
      {PAIRS.map(([seed, a, b]) => <Marble key={seed} seed={seed} mine={a} theirs={b} width={width} height={205} made={m} />)}
    </ScrollView>
  );
}
