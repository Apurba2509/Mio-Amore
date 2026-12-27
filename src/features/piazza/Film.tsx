/** A short film in a paper frame. It plays without a sound when it comes into view; a tap gives it its voice. */
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { buzz } from '@/feel';
import { usePaper } from '@/paper/kit';

/**
 * `poster` is its first picture. It always lies underneath: before the film has begun, and when
 * one comes back to the app, there is nothing on it for a moment.
 */
export const Film = memo(function Film({ uri, poster, width, ratio, playing }: { uri: string | number; poster?: string | number; width: number; ratio: number; playing: boolean }) {
  const t = usePaper();
  const [loud, setLoud] = useState(false);
  const player = useVideoPlayer(typeof uri === 'string' ? { uri } : uri, (p) => {
    p.loop = true;
    p.muted = true;
  });
  useEffect(() => {
    if (playing) player.play();
    else player.pause();
  }, [player, playing]);
  useEffect(() => {
    player.muted = !loud;
  }, [loud, player]);
  useEffect(() => {
    if (!playing) setLoud(false);
  }, [playing]);
  const m = width * 0.045;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={loud ? 'A film. Sound is on' : 'A film. Tap for sound'} onPress={() => { buzz('light'); setLoud(!loud); }} style={[s.frame, { width, padding: m, backgroundColor: t.night ? '#5A3B2E' : '#2A1C18', boxShadow: `0px 4px 12px rgba(${t.shade},${t.night ? 0.55 : 0.28})` }]}>
      {/* The holes of a strip of film. */}
      {(['left', 'right'] as const).map((side) => (
        <View key={side} style={[s.holes, { [side]: m * 0.26, top: m, bottom: m }]}>
          {Array.from({ length: Math.round((width / ratio) / 22) }, (_, i) => <View key={i} style={{ width: m * 0.46, height: 9, borderRadius: 1.6, backgroundColor: t.ground }} />)}
        </View>
      ))}
      <View style={{ width: width - m * 2, height: (width - m * 2) / ratio }}>
        {poster !== undefined ? <Image source={typeof poster === 'string' ? { uri: poster } : poster} contentFit="cover" style={StyleSheet.absoluteFill} /> : null}
        <VideoView player={player} nativeControls={false} contentFit="cover" surfaceType="textureView" style={StyleSheet.absoluteFill} />
      </View>
      <View style={[s.sound, { opacity: loud ? 0 : 1 }]}>
        <Svg width={22} height={22} viewBox="0 0 22 22">
          <Path d="M3 8.6H6.6L11.4 4.4V17.6L6.6 13.4H3ZM14.4 8.6L19 13.2M19 8.6L14.4 13.2" stroke="#FFF6E6" strokeWidth={1.9} strokeLinejoin="round" strokeLinecap="round" fill="none" />
        </Svg>
      </View>
    </Pressable>
  );
});

const s = StyleSheet.create({
  frame: { borderRadius: 3 },
  holes: { position: 'absolute', justifyContent: 'space-between' },
  sound: { position: 'absolute', right: 22, bottom: 18, pointerEvents: 'none' },
});
