/** A knitted glove that shows a number, the way it is done in hand cricket: six is the thumb alone. */
import { memo } from 'react';
import Svg, { G, Path } from 'react-native-svg';

import { FINGERS, HANDS, PALM, THUMB } from './shapes';

/** Rows of stitches, one hooked into the other. */
const KNIT = Array.from({ length: 24 }, (_, i) => `M${33 + (i % 6) * 7.4} ${68 + Math.floor(i / 6) * 10}l3 4.4l3 -4.4`).join('');

export const Glove = memo(function Glove({ n, color, size }: { /** 0 is a fist. */ n: number; color: string; size: number }) {
  const hand = HANDS[n] ?? HANDS[0];
  const fingers = FINGERS.map((f, i) => f[hand[i + 1] ? 0 : 1]);
  const thumb = THUMB[hand[0] ? 0 : 1];
  const line = { strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  return (
    <Svg width={size} height={size * 1.32} viewBox="-4 0 100 132">
      <G>
        {/* The cuff, ribbed. */}
        <Path d="M35 106H71Q75 106 75 110V126Q75 130 71 130H35Q31 130 31 126V110Q31 106 35 106Z" fill="#FFF6E6" />
        <Path d="M37 108V128M43.6 108V128M50.2 108V128M56.8 108V128M63.4 108V128M70 108V128" stroke="#D9C0A2" strokeWidth={1.8} {...line} />
        <Path d="M31 115H75M31 121H75" stroke={color} strokeWidth={2.6} {...line} />
        {/* Loose ends of wool all round it, then the glove itself, each finger a little apart from the next. */}
        {[...fingers, ...(hand[0] ? [thumb] : [])].map((d) => <Path key={d} d={d} stroke={color} strokeWidth={17} strokeDasharray="1.4 2.6" {...line} strokeLinecap="butt" />)}
        <Path d={PALM} fill={color} stroke={color} strokeWidth={4} strokeDasharray="1.6 2.8" strokeLinecap="round" />
        {fingers.map((d) => <Path key={d} d={d} stroke="#1A0A08" strokeOpacity={0.2} strokeWidth={15.6} {...line} />)}
        {fingers.map((d) => <Path key={`f${d}`} d={d} stroke={color} strokeWidth={13.4} {...line} />)}
        {fingers.map((d) => <Path key={`l${d}`} d={d} stroke="#FFFFFF" strokeOpacity={0.24} strokeWidth={3.4} strokeDasharray="3.4 4.2" {...line} />)}
        <Path d={PALM} fill={color} />
        <Path d={KNIT} stroke="#FFFFFF" strokeOpacity={0.26} strokeWidth={1.7} {...line} />
        {/* What is bent lies on the palm. */}
        {hand.slice(1).map((on, i) => (on ? null : <Path key={i} d={`M${27.5 + i * 13.6} 74q6 5 12 0`} stroke="#1A0A08" strokeOpacity={0.26} strokeWidth={2.2} {...line} />))}
        <Path d={thumb} stroke="#1A0A08" strokeOpacity={0.24} strokeWidth={15.8} {...line} />
        <Path d={thumb} stroke={color} strokeWidth={13.4} {...line} />
        <Path d={thumb} stroke="#FFFFFF" strokeOpacity={0.24} strokeWidth={3.4} strokeDasharray="3.4 4.2" {...line} />
      </G>
    </Svg>
  );
});
