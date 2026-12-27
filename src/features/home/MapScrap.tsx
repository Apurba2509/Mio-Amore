/**
 * A folded map on the page: the door to the live map, and how far you are from each other.
 * It is always there. Somebody who has never shared where they are would not find the map otherwise.
 */
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import type { Someone } from '@/data';
import { INK } from '@/features/map/style';
import { distanceText } from '@/lib/geo';
import { Face } from '@/paper/Face';
import { Fibre, Ink, Press, rest, Stitched, usePaper } from '@/paper/kit';

const [W, H] = [350, 154];
const FACE = 50;
/** Where the two of you lie on the scrap, in its own units. */
const ME = { x: 74, y: 100 };
const THEM = { x: 272, y: 54 };

export interface Whereabouts {
  km?: number;
  me: boolean;
  them: boolean;
}

const words = ({ km, me, them }: Whereabouts, name: string): [string, string] =>
  km !== undefined
    ? [distanceText(km), 'See each other move, and the way in between.']
    : them
      ? [`${name} is on the map`, 'Show where you are too, and you see the way to each other.']
      : me
        ? ['You are on the map', `${name} is not there yet. Ask, and you see the way to each other.`]
        : ['Find each other', 'Both of you on one map, live, with the way in between. Only while you want it.'];

/** A place on the map: a face, or an empty ring that waits for one. */
function Spot({ who, on, at, k, thread }: { who: Someone; on: boolean; at: { x: number; y: number }; k: number; thread: string }) {
  const t = usePaper();
  return (
    <View style={[s.spot, { left: at.x * k - FACE / 2 - 4, top: at.y - FACE / 2 - 8 }]}>
      <Svg width={FACE + 8} height={FACE + 18} style={s.abs as never}>
        {on ? <Path d={`M${FACE / 2 + 4} ${FACE + 17}l-7 -13h14z`} fill={thread} /> : null}
        <Circle cx={FACE / 2 + 4} cy={FACE / 2 + 4} r={FACE / 2 + 1.6} fill={on ? t.photo : 'none'} stroke={thread} strokeWidth={2.8} strokeDasharray="6 4" strokeLinecap="round" strokeOpacity={on ? 1 : 0.75} />
      </Svg>
      {on ? (
        <View style={s.face}>
          <Face who={who} size={FACE - 4} round eyes="happy" />
        </View>
      ) : null}
    </View>
  );
}

export const MapScrap = memo(function MapScrap({ width, me, them, where, onOpen }: { width: number; me: Someone; them: Someone; where: Whereabouts; onOpen: () => void }) {
  const t = usePaper();
  const c = INK[t.night ? 'night' : 'day'];
  const k = width / W;
  const [title, line] = words(where, them.name);
  const fold = `rgb(${t.shade})`;
  return (
    <View style={s.all}>
      <Ink kind="h2">{title}</Ink>
      <Press label={`${title}. Open the map`} tilt={-0.7} onPress={onOpen} style={[{ width, height: H, backgroundColor: c.land }, rest(t, 2)]}>
        <View style={s.clip}>
          <Svg width={width} height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="fold" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={fold} stopOpacity={0.12} />
                <Stop offset="1" stopColor={fold} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {/* a park, a river, the streets of a small town */}
            <Path d="M196 -4C214 14 250 20 286 14C300 10 304 4 306 -4Z" fill={c.park} />
            <Path d="M-4 40C16 32 44 34 56 48C64 60 46 74 28 72C14 70 2 66 -4 68Z" fill={c.park} />
            <Path d="M-6 132C40 118 84 146 132 134C186 120 206 92 252 96C292 100 312 128 358 118V160H-6Z" fill={c.water} />
            <Path d="M30 146q8 -5 16 0t16 0M206 122q8 -5 16 0t16 0M296 142q8 -5 16 0t16 0" stroke={c.wave} strokeWidth={1.6} fill="none" strokeLinecap="round" />
            <G stroke={c.street} strokeWidth={7} fill="none" strokeLinecap="round">
              <Path d="M-6 92C60 84 120 104 168 88C220 70 262 40 356 44" />
              <Path d="M96 -6C104 30 92 62 112 98" />
              <Path d="M176 -6C168 26 186 56 178 88" />
              <Path d="M318 -6C306 24 312 58 300 96" />
            </G>
            <G stroke={c.street} strokeWidth={3.6} fill="none" strokeLinecap="round">
              <Path d="M-6 22C40 14 70 22 98 16C140 8 160 26 176 24C230 20 270 34 356 18" />
              <Path d="M52 -6C46 30 62 60 54 90M140 -6C146 30 132 64 142 96M228 26C222 44 236 52 230 68M264 24C260 34 268 42 264 52" />
              <Path d="M100 54C126 48 150 58 182 52M186 60C206 56 218 48 230 50" />
            </G>
            {/* the way from one to the other, once both are there */}
            {where.km !== undefined ? <Path d={`M${ME.x + 24} ${ME.y - 6}C140 108 190 92 ${THEM.x - 26} ${THEM.y + 4}`} stroke={t.thread} strokeWidth={3} strokeDasharray="9 7" strokeLinecap="round" fill="none" /> : null}
            {/* it was folded twice */}
            <Rect x={W / 3} y={0} width={16} height={H} fill="url(#fold)" />
            <Rect x={(W * 2) / 3} y={0} width={16} height={H} fill="url(#fold)" />
          </Svg>
          <Fibre card strength={0.7} />
        </View>
        <Spot who={them} on={where.them} at={THEM} k={k} thread={t.thread} />
        <Spot who={me} on={where.me} at={ME} k={k} thread={t.night ? t.butter.line : '#C79A3E'} />
      </Press>
      <View style={s.foot}>
        <Ink kind="small" soft style={s.line}>
          {line}
        </Ink>
        <Stitched title="Open the map" onPress={onOpen} />
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  all: { paddingHorizontal: 22, gap: 12 },
  clip: { ...StyleSheet.absoluteFill, overflow: 'hidden', borderRadius: 2 },
  abs: { position: 'absolute', left: 0, top: 0 },
  spot: { position: 'absolute', width: FACE + 8, height: FACE + 18 },
  face: { position: 'absolute', left: 6, top: 6, width: FACE - 4, height: FACE - 4, borderRadius: FACE / 2, overflow: 'hidden' },
  foot: { flexDirection: 'row', alignItems: 'flex-end', gap: 18 },
  line: { flex: 1 },
});
