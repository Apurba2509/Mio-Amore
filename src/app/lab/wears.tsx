/** Design lab: every outfit, every wool. /lab/wears */
import { Image } from 'expo-image';
import { ScrollView, View } from 'react-native';

import { COAT_NAMES, DYE_NAMES, WEAR_NAMES } from '@/data/look';
import { Ink } from '@/paper/kit';
import { usePortrait } from '@/paper/portrait';
import type { Cast } from '@/scene/FeltOtter';

function One({ cast, size }: { cast: Cast; size: number }) {
  const uri = usePortrait(cast, size);
  return (
    <View style={{ alignItems: 'center' }}>
      {uri ? <Image source={{ uri }} style={{ width: size, height: size }} /> : <View style={{ width: size, height: size }} />}
      <Ink kind="small">{cast.wear} {cast.coat}</Ink>
    </View>
  );
}

export default function Wears() {
  return (
    <ScrollView contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 10, justifyContent: 'center' }}>
      {WEAR_NAMES.map((wear, i) => <One key={wear} size={124} cast={{ coat: COAT_NAMES[i % COAT_NAMES.length], wear, dye: DYE_NAMES[i % DYE_NAMES.length], eyes: 'dot', mouth: 'w', blush: 1 }} />)}
    </ScrollView>
  );
}
