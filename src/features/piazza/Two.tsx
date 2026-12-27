/** Both faces of a couple, one a little in front of the other. */
import { View } from 'react-native';

import type { Profile } from '@/data/piazza';
import type { PublicLook } from '@/data/look';
import { Face } from '@/paper/Face';

/** A couple's photo comes in one size only, small enough for a list of many couples. */
export const outside = (l: PublicLook) => ({ look: l, face: l.face ? { big: l.face, small: l.face } : undefined });

export function Two({ profile, size = 40 }: { profile: Pick<Profile, 'looks'>; size?: number }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {profile.looks.slice(0, 2).map((l, i) => (
        <View key={i} style={{ marginLeft: i ? -size * 0.3 : 0 }}>
          <Face who={outside(l)} size={size} tilt={i ? 4 : -4} framed={size > 80} />
        </View>
      ))}
    </View>
  );
}
