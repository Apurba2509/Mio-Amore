/** The strip along the bottom: five things on a shelf, sewn on with red thread. */
import { Image } from 'expo-image';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { buzz } from '@/feel';
import type { Cast } from '@/scene/FeltOtter';

import { KEEP, type KeepName } from './keep';
import { Fibre, Ink, Thread } from './kit';
import { usePortrait } from './portrait';
import { usePaper } from './theme';

export type Room = 'home' | 'chat' | 'together' | 'memories' | 'piazza';
const ROOMS: { id: Room; label: string; keep?: KeepName }[] = [
  { id: 'home', label: 'Home' },
  { id: 'chat', label: 'Chat', keep: 'tins' },
  { id: 'together', label: 'Together', keep: 'cup' },
  { id: 'memories', label: 'Memories', keep: 'camera' },
  { id: 'piazza', label: 'Piazza', keep: 'fountain' },
];
export const DOCK_H = 74;

function Thing({ room, on, me, unread, onPress }: { room: (typeof ROOMS)[number]; on: boolean; me: Cast; unread?: number; onPress: () => void }) {
  const t = usePaper();
  const face = usePortrait(me, 60, 'face');
  const p = useDerivedValue(() => withSpring(on ? 1 : 0, { damping: 11, stiffness: 190, mass: 0.7 }));
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: -9 * p.get() }, { rotate: `${-5 * p.get()}deg` }, { scale: 0.92 + 0.24 * p.get() }] }));
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      accessibilityLabel={room.label}
      onPressIn={() => buzz('tick')}
      onPress={onPress}
      style={s.thing}>
      <View style={s.stand}>
        <Animated.View style={lift}>
          {room.keep ? <Image source={KEEP[room.keep][t.room]} style={s.keep} contentFit="contain" /> : face ? <Image source={{ uri: face }} style={s.face} contentFit="contain" /> : <View style={s.face} />}
        </Animated.View>
        {unread ? (
          <View style={[s.badge, { backgroundColor: t.cherry }]}>
            <Ink kind="tiny" color={t.onCherry}>
              {unread > 9 ? '9+' : unread}
            </Ink>
          </View>
        ) : null}
      </View>
      <Ink kind="tiny" color={on ? t.ink : t.faint} numberOfLines={1}>
        {room.label}
      </Ink>
    </Pressable>
  );
}

export function Dock({ at, me, unread, onGo }: { at: Room; me: Cast; unread?: Partial<Record<Room, number>>; onGo: (r: Room) => void }) {
  const t = usePaper();
  const inset = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  return (
    <View accessibilityRole="tablist" style={[s.dock, { paddingBottom: Math.max(inset.bottom, 8), backgroundColor: t.night ? '#2C1F1F' : '#FFFAF0', boxShadow: `0px -3px 14px rgba(${t.shade},${t.night ? 0.55 : 0.16})` }]}>
      <View style={[StyleSheet.absoluteFill, s.clip]}>
        <Fibre />
      </View>
      <Thread width={Math.min(width, 620)} style={s.thread} />
      <View style={s.row}>
        {ROOMS.map((r) => (
          <Thing key={r.id} room={r} on={r.id === at} me={me} unread={unread?.[r.id]} onPress={() => onGo(r.id)} />
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  clip: { overflow: 'hidden', pointerEvents: 'none' },
  thread: { position: 'absolute', top: 5, alignSelf: 'center' },
  row: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: 12, paddingHorizontal: 6, maxWidth: 560, alignSelf: 'center', width: '100%' },
  thing: { flex: 1, alignItems: 'center', gap: 1 },
  stand: { width: 58, height: 46, alignItems: 'center', justifyContent: 'center' },
  keep: { width: 56, height: 56, marginTop: -4 },
  face: { width: 46, height: 46, marginTop: -2 },
  badge: { position: 'absolute', right: 0, top: -2, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
});
