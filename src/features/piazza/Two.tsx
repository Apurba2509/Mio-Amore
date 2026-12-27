/** Both faces of a couple, one a little in front of the other. */
import { View } from 'react-native';

import type { Profile } from '@/data/piazza';
import { Portrait } from '@/paper/portrait';

export function Two({ profile, size = 40 }: { profile: Pick<Profile, 'looks'>; size?: number }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {profile.looks.slice(0, 2).map((l, i) => (
        <View key={i} style={{ marginLeft: i ? -size * 0.3 : 0 }}>
          <Portrait cast={{ ...l, eyes: 'dot', mouth: 'w', blush: 1 }} size={size} crop="face" />
        </View>
      ))}
    </View>
  );
}
