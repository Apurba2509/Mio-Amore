/**
 * The house: rooms on one floor, and the dock to walk between them. Chat opens over it, with the whole screen
 * to itself. It is a house for two. Whoever has nobody, not yet or not any more, stands in front of it: that is
 * the first page (`Start`), with their account in their pocket, and Amore to look around with.
 */
import { router, Tabs } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { session, useAlone, useMe, useSession } from '@/data';
import { useUnread } from '@/features/chat/unread';
import { toChat, warm } from '@/features/chat/warm';
import { Start } from '@/features/start/Start';
import { feel } from '@/feel';
import { Dock, type Room } from '@/paper/Dock';
import { usePaper } from '@/paper/theme';
import type { Cast } from '@/scene/FeltOtter';

const NAMES: Record<string, Room> = { index: 'home', together: 'together', memories: 'memories', piazza: 'piazza' };

/** Only what the dock needs of the navigator, whatever its version calls the rest. */
interface Rail {
  state: { index: number; routes: { key: string; name: string }[] };
  navigateToTab: (key: string) => void;
}

function Floor({ state, navigateToTab }: Rail) {
  const { look } = useMe();
  const unread = useUnread();
  const me: Cast = useMemo(() => ({ ...look, eyes: 'dot', mouth: 'w', blush: 1 }), [look]);
  const at = NAMES[state.routes[state.index].name] ?? 'home';
  const go = (r: Room) => {
    if (r === 'chat') return toChat();
    if (r === at) return feel.tick();
    const to = state.routes.find((x) => NAMES[x.name] === r);
    if (to) navigateToTab(to.key);
  };
  // The chat is where everybody goes first. It gets ready while you look at the sea, so it opens
  // at once. Only the first time after a start: after that the phone knows it by heart.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const f = setTimeout(() => {
      if (!warm.up) router.prefetch('/chat');
    }, 3200);
    return () => clearTimeout(f);
  }, []);
  return <Dock at={at} me={me} unread={useMemo(() => ({ chat: unread }), [unread])} onGo={go} />;
}

export default function Rooms() {
  const { status } = useSession();
  const alone = useAlone();
  const t = usePaper();
  // Signing up goes on for a few pages after there is an account.
  const [starting, setStarting] = useState(false);
  useEffect(() => {
    if (status === 'out') setStarting(true);
  }, [status]);
  useEffect(() => session.onPaired(() => setStarting(false)), []);
  const onIn = useCallback(() => setStarting(false), []);
  if (status === 'out' || alone || (starting && status === 'in')) return <Start onIn={onIn} />;
  if (status !== 'in') return <View style={s.fill} />;
  return (
    <Tabs tabBar={(p) => <Floor state={p.state} navigateToTab={p.navigateToTab} />} detachInactiveScreens={false} screenOptions={{ headerShown: false, animation: 'shift', sceneStyle: { backgroundColor: t.ground } }}>
      {/* Only rooms that are named here can be entered. */}
      <Tabs.Screen name="index" />
      <Tabs.Screen name="together" />
      <Tabs.Screen name="memories" />
      <Tabs.Screen name="piazza" />
    </Tabs>
  );
}

const s = StyleSheet.create({ fill: { flex: 1 } });
