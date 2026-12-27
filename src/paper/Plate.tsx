/** An old book plate, pasted on: scooped corners, one fine line, and our mark. */
import { type ReactNode, useMemo } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { Fibre } from './kit';
import { MARK } from './mark';
import { usePaper } from './theme';

const outline = (w: number, h: number, r: number) => `M${r} 0H${w - r}A${r} ${r} 0 0 0 ${w} ${r}V${h - r}A${r} ${r} 0 0 0 ${w - r} ${h}H${r}A${r} ${r} 0 0 0 0 ${h - r}V${r}A${r} ${r} 0 0 0 ${r} 0Z`;

export function Plate({ width, height, seal = true, style, children }: { width: number; height: number; /** With our little mark on top. */ seal?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const t = usePaper();
  const edge = useMemo(() => outline(width, height, 11), [height, width]);
  const inner = useMemo(() => outline(width - 12, height - 12, 10), [height, width]);
  return (
    <View style={[s.plate, { width, height }, style]}>
      <Svg width={width + 8} height={height + 10} style={s.abs as never}>
        <G x={t.lean * 2.4} y={3.2}>
          <Path d={edge} fill={`rgba(${t.shade},0.35)`} />
        </G>
        <Path d={edge} fill={t.cream.bg} />
        <G x={6} y={6}>
          <Path d={inner} fill="none" stroke={t.cream.ink} strokeOpacity={0.42} strokeWidth={1} />
        </G>
      </Svg>
      <View style={s.tooth}>
        <Fibre card strength={0.8} />
      </View>
      {seal ? <Mark size={25} hole={t.cream.bg} /> : null}
      {children}
    </View>
  );
}

/** The heart with an otter's face. */
export const Mark = ({ size, hole, colour = '#B0223C' }: { size: number; /** The paper that shows through. */ hole: string; colour?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 96 96">
    {MARK.ears.map(([x, y, r]) => <Circle key={x} cx={x} cy={y} r={r} fill={colour} />)}
    <Path d={MARK.heart} fill={colour} />
    {MARK.eyes.map(([x, y, r]) => <Circle key={x} cx={x} cy={y} r={r + 0.6} fill={hole} />)}
    <Path d={MARK.nose} fill={hole} />
    <Path d={MARK.lines} stroke={hole} strokeWidth={3.4} strokeLinecap="round" fill="none" />
  </Svg>
);

const s = StyleSheet.create({
  abs: { position: 'absolute', left: 0, top: 0 },
  plate: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  tooth: { position: 'absolute', left: 3, right: 3, top: 3, bottom: 3, borderRadius: 10, overflow: 'hidden' },
});
