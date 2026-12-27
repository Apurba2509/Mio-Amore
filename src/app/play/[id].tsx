/** A table for two. Whoever is not looking finds everything as it was. */
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useDerivedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { gameOf } from '@/content/games';
import { type Someone, useSession } from '@/data';
import { feel } from '@/feel';
import { DrawBoard } from '@/games/boards/Draw';
import { FourBoard } from '@/games/boards/Four';
import { KnowBoard } from '@/games/boards/Know';
import { PairsBoard } from '@/games/boards/Pairs';
import { QuiltBoard } from '@/games/boards/Quilt';
import { woolFor } from '@/games/colours';
import { Four, Pairs, Quilt } from '@/games/rules';
import { startGame, tableOf, useGame, waitingFor } from '@/games/useGame';
import { burst } from '@/paper/Burst';
import { Arrow } from '@/paper/Calendar';
import { Fibre, Ink, Label, Thread, usePaper } from '@/paper/kit';
import { Portrait } from '@/paper/portrait';
import { SPRING } from '@/theme';

function Seat({ who, turn, count, colour, mood }: { who: Someone; turn: boolean; count?: number; colour: string; mood?: 'glad' | 'sad' }) {
  const p = useDerivedValue(() => withSpring(turn ? 1 : 0, SPRING.bouncy));
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -5 * p.get() }, { scale: 1 + 0.08 * p.get() }] }));
  return (
    <View style={s.seat}>
      <Animated.View style={a}>
        <Portrait cast={{ ...who.look, eyes: mood === 'glad' ? 'happy' : mood === 'sad' ? 'teary_sad' : turn ? 'dot' : 'side', mouth: mood === 'glad' ? 'smile' : 'w', blush: 1 }} size={74} />
      </Animated.View>
      <Ink kind="small" numberOfLines={1}>
        {who.name}
        {count !== undefined ? `  ${count}` : ''}
      </Ink>
      <View style={{ opacity: turn ? 1 : 0 }}>
        <Thread width={56} color={colour} />
      </View>
    </View>
  );
}

export default function Play() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { status } = useSession();
  const t = usePaper();
  const inset = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const p = useGame(id);
  const { game, moves, me, them, uid, play, end } = p;
  const kind = game?.d.g;
  const table = useMemo(() => (game && (kind === 'quilt' || kind === 'four' || kind === 'pairs') ? tableOf(game, moves, uid, them.uid) : undefined), [game, kind, moves, them.uid, uid]);
  const over = game?.d.over ?? table?.over;
  const [a, b] = woolFor(me.look.dye, them.look.dye);
  const colours = useMemo(() => ({ [uid]: a, [them.uid ?? 'nobody']: b }), [a, b, them.uid, uid]);
  const turn = game ? waitingFor(game, moves, uid, them.uid) : 'over';

  // The end is written down once, by whoever sees it first.
  useEffect(() => {
    if (table?.over && game && !game.d.over) end(table.over);
  }, [end, game, table]);
  const known = useRef(!!over);
  useEffect(() => {
    if (!over || known.current) return;
    known.current = true;
    if (over.won === uid || kind === 'know' || (kind === 'draw' && over.won)) {
      feel.fanfare();
      burst({ kind: 'confetti' });
    } else feel.yay();
  }, [kind, over, uid]);
  const move = useCallback((v: unknown) => {
    feel.pop();
    play(v);
  }, [play]);

  if (status === 'out') return <Redirect href="/" />;
  if (!game) return <View style={[s.fill, { backgroundColor: t.ground }]} />;
  const w = Math.min(width - 32, 420);
  const mine = turn === 'me' && !over;
  const names = { me: over?.won === uid, them: !!over?.won && over.won !== uid };
  const count = (u: string | undefined) => (table instanceof Quilt || table instanceof Pairs ? table.count(u ?? 'nobody') : undefined);
  const again = () => {
    // The one who lost begins. After a drawing, the pencil changes hands.
    const first = kind === 'draw' ? (game.d.setup.first === uid ? them.uid ?? uid : uid) : over?.won === uid ? them.uid ?? uid : uid;
    router.replace(`/play/${startGame(kind as never, first)}`);
  };
  return (
    <View style={[s.fill, { backgroundColor: t.ground }]}>
      <StatusBar style={t.night ? 'light' : 'dark'} animated />
      <Fibre />
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: inset.top + 8, paddingBottom: inset.bottom + 40, paddingHorizontal: 16, gap: 14 }}>
        <View style={s.top}>
          <Arrow to={-1} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/together'))} />
          <Ink kind="h2">{gameOf(kind ?? '')?.name}</Ink>
          <View style={s.gap} />
        </View>
        <View style={s.seats}>
          <Seat who={me} turn={mine} count={count(uid)} colour={a} mood={over ? (names.me ? 'glad' : over.won && kind !== 'draw' ? 'sad' : 'glad') : undefined} />
          <Ink kind="h3" center style={s.say} soft={!mine && !over}>
            {over ? (kind === 'know' || kind === 'draw' ? '' : over.tie ? 'Nobody wins, nobody pays' : names.me ? 'You win' : `${them.name} wins`) : mine ? 'Your turn' : `${them.name}’s turn`}
          </Ink>
          <Seat who={them} turn={turn === 'them' && !over} count={count(them.uid)} colour={b} mood={over ? (names.them || !over.won ? 'glad' : kind === 'draw' ? 'glad' : 'sad') : undefined} />
        </View>
        <View style={s.board}>
          {table instanceof Quilt ? <QuiltBoard q={table} width={w} colours={colours} mine={mine} onPlay={move} /> : null}
          {table instanceof Four ? <FourBoard f={table} width={w} colours={colours} mine={mine} onPlay={move} /> : null}
          {table instanceof Pairs ? <PairsBoard g={table} width={w} colours={colours} looks={game.d.setup.first === uid ? [me.look, them.look] : [them.look, me.look]} mine={mine} onPlay={move} /> : null}
          {kind === 'draw' ? <View style={s.wide}><DrawBoard p={p} /></View> : null}
          {kind === 'know' ? <View style={s.wide}><KnowBoard p={p} /></View> : null}
        </View>
        {over ? (
          <Animated.View entering={FadeInDown.delay(500).duration(320)} style={s.again}>
            <Label title={kind === 'draw' ? (game.d.setup.first === uid ? `Now ${them.name} draws` : 'Now you draw') : 'Once more'} onPress={again} />
          </Animated.View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  gap: { width: 38 },
  seats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  seat: { width: 96, alignItems: 'center' },
  say: { flex: 1 },
  board: { alignItems: 'center' },
  wide: { width: '100%', maxWidth: 460, paddingHorizontal: 8 },
  again: { alignItems: 'center', paddingTop: 6 },
});
