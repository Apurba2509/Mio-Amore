/** A voice, sewn: every stitch is as high as the voice was loud. */
import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { buzz } from '@/feel';
import { mmss } from '@/lib/peaks';
import { Ink } from '@/paper/kit';

import { faster, heard, listen, usePlaying, type Voice } from './voice-box';

const [STEP, TALL] = [4.4, 34];

export function Stitches({ peaks, color, width, faded }: { peaks: number[]; color: string; width?: number; faded?: boolean }) {
  const d = useMemo(() => peaks.map((p, i) => {
    const h = 3 + (p / 100) * (TALL - 6);
    return `M${(i * STEP + 2).toFixed(1)} ${((TALL - h) / 2).toFixed(1)}l0.7 ${h.toFixed(1)}`;
  }).join(''), [peaks]);
  return (
    <Svg width={width ?? peaks.length * STEP + 2} height={TALL}>
      <Path d={d} stroke={color} strokeOpacity={faded ? 0.32 : 1} strokeWidth={2.5} strokeLinecap="round" />
    </Svg>
  );
}

export const VoiceNote = memo(function VoiceNote({ id, voice, color }: { id: string; voice: Voice; color: string }) {
  const now = usePlaying();
  const mine = now.id === id;
  const w = voice.peaks.length * STEP + 2;
  const done = useAnimatedStyle(() => ({ width: mine ? heard.get() * w : 0 }), [mine, w]);
  return (
    <View style={s.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={mine && now.on ? 'Pause' : `Listen, ${mmss(voice.ms)}`} hitSlop={10} onPress={() => { buzz('light'); void listen(id, voice); }}>
        <Svg width={34} height={34}>
          {mine && now.on ? <Path d="M12 8.6C11.8 14 12.2 20 12 25.4M22 8.4C22.3 14 21.8 20 22 25.6" stroke={color} strokeWidth={4} strokeLinecap="round" /> : <Path d="M11 8.4C10.6 14 10.7 20 11.2 25.8C16.4 23.4 21.6 20.6 26.2 17.2C21.8 13.6 16.4 10.6 11 8.4Z" fill={color} stroke={color} strokeWidth={2} strokeLinejoin="round" />}
        </Svg>
      </Pressable>
      <View style={{ width: w, height: TALL }}>
        <Stitches peaks={voice.peaks} color={color} faded />
        <Animated.View style={[s.done, done]}>
          <Stitches peaks={voice.peaks} color={color} width={w} />
        </Animated.View>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={mine ? `Speed, now ${now.rate}` : mmss(voice.ms)} hitSlop={8} disabled={!mine} onPress={() => { buzz('tick'); faster(voice.ms); }} style={s.time}>
        <Ink kind="tiny" color={color}>
          {mine && (now.on || now.rate !== 1) ? `${now.rate}×` : mmss(voice.ms)}
        </Ink>
      </Pressable>
    </View>
  );
});

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  done: { position: 'absolute', left: 0, top: 0, height: TALL, overflow: 'hidden' },
  time: { minWidth: 30, alignItems: 'flex-end' },
});
