/**
 * Somebody's picture, wherever it only says who: the photo they chose, or else
 * their otter. Where a feeling shows (moods, games, the harbour) it stays the
 * otter, because a photo cannot blush.
 */
import { Image } from 'expo-image';
import { PixelRatio, View } from 'react-native';

import type { Look } from '@/data/look';
import type { Cast } from '@/scene/FeltOtter';

import { usePaper } from './kit';
import { Portrait } from './portrait';

export interface Faced {
  look: Look;
  face?: { big: string; small: string };
}

/** As tall as a passport photo: height by width. */
export const TALL = 1.22;
/** In a square or a circle the lower part goes, never the eyes. */
const EYES = { top: '26%', left: '50%' } as const;
/** The wall behind an otter that has its passport photo taken. */
export const STUDIO = '#BFDADB';
/** How wide the small copy is, in pixels. */
const SMALL = 256;

export const pictureFor = (face: NonNullable<Faced['face']>, width: number) => (width * PixelRatio.get() > SMALL * 1.1 ? face.big : face.small);

export function Face({ who, size, round, tilt = 0, eyes = 'dot', crop = 'face', framed }: { who: Faced; size: number; /** For a round frame. Otherwise a small print with a white edge. */ round?: boolean; tilt?: number; /** The otter's eyes, if it is one. */ eyes?: Cast['eyes']; crop?: 'bust' | 'face'; /** The otter gets a print of its own too. For large pictures, where a photo and an otter stand side by side. */ framed?: boolean }) {
  const t = usePaper();
  const cast: Cast = { ...who.look, eyes, mouth: 'w', blush: 1 };
  if (!who.face && !framed) return <Portrait cast={cast} size={size} crop={crop} />;
  if (round && who.face) return <Image source={{ uri: pictureFor(who.face, size) }} style={{ width: size, height: size }} contentFit="cover" contentPosition={EYES} />;
  const w = Math.round(size * 0.8);
  const edge = Math.max(1.4, size * 0.05);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: w, height: Math.round(w * 1.18), padding: edge, backgroundColor: t.photo, borderRadius: Math.max(1.5, size * 0.03), boxShadow: `0px ${size > 60 ? 2 : 1}px ${size > 60 ? 5 : 2.4}px rgba(${t.shade},${t.night ? 0.6 : 0.34})`, transform: [{ rotate: `${tilt}deg` }] }}>
        {who.face ? (
          <Image source={{ uri: pictureFor(who.face, size) }} style={{ flex: 1, borderRadius: 1 }} contentFit="cover" contentPosition={EYES} />
        ) : (
          <View style={{ flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end', backgroundColor: STUDIO }}>
            <Portrait cast={cast} size={(w - edge * 2) * 1.04} />
          </View>
        )}
      </View>
    </View>
  );
}
