/** Things for two: games, the jar, the wishes, and everything you have told each other so far. */
import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type GameId, gameOf, GAMES } from '@/content/games';
import { QUESTIONS } from '@/content/questions';
import { useList, useSession, useThem } from '@/data';
import { openAnswer } from '@/features/home/sheets';
import { isNewGame, sayIfTheyLack } from '@/features/news/state';
import { Room } from '@/features/Room';
import { Cover } from '@/features/together/Covers';
import { Cupboard } from '@/features/together/Cupboard';
import { Deck } from '@/features/together/Deck';
import { Jar } from '@/features/together/Jar';
import { Wishes } from '@/features/together/Wishes';
import { feel } from '@/feel';
import { goingOn, whatNow } from '@/games/going';
import { Owed } from '@/games/Stake';
import { startGame } from '@/games/useGame';
import { ago } from '@/lib/dates';
import { enter } from '@/lib/enter';
import { DOCK_H } from '@/paper/Dock';
import { Fibre, Ink, Press, rest, Stitched, usePaper } from '@/paper/kit';
import { slip } from '@/paper/Over';
import { UnderClock } from '@/paper/UnderClock';

/** More open games than this, and the shelf below them slips out of sight. */
const FEW = 3;

const Together = memo(function Together() {
  const t = usePaper();
  const inset = useSafeAreaInsets();
  const { uid = '', couple } = useSession();
  const them = useThem();
  const games = useList('game');
  const moves = useList('move');
  const answers = useList('answer');
  const going = useMemo(() => goingOn(games, moves, uid, them.uid), [games, moves, them.uid, uid]);
  const score = useMemo(() => {
    const over = games.filter((g) => g.d.over?.won && g.d.g !== 'draw');
    const mine = over.filter((g) => g.d.over!.won === uid).length;
    return over.length ? [mine, over.length - mine] : undefined;
  }, [games, uid]);
  const both = useMemo(() => {
    const by = new Map<string, number>();
    answers.forEach((a) => by.set(a.d.q, (by.get(a.d.q) ?? 0) + 1));
    return [...by].filter(([, n]) => n > 1).map(([q]) => QUESTIONS.find((x) => x.id === q)).filter((q): q is NonNullable<typeof q> => !!q).reverse();
  }, [answers]);
  const now = useRef({ games, uid, them });
  now.current = { games, uid, them };
  const begin = useCallback((id: GameId | 'touch') => {
    const { them: who } = now.current;
    if (!who.here) return slip({ keep: 'cup', title: 'It takes two', body: `Bring ${who.name} here first.` });
    feel.paper();
    if (id === 'touch') return enter('/touch');
    sayIfTheyLack(id);
    const open_ = now.current.games.find((g) => !g.d.over && g.d.g === id);
    // Only the first tap may start one.
    enter(() => `/play/${open_?.id ?? startGame(id, now.current.uid)}`, `play ${id}`);
  }, []);
  const lies = going.map((x) => x.id).sort().join();
  const open = useMemo(() => new Set(lies.split(',')), [lies]);
  const [every, setEvery] = useState(false);
  // Looked at again whenever this page is in front: a box that was opened loses its flag.
  const front = useIsFocused();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fresh = useMemo(() => new Set(GAMES.filter((g) => isNewGame(g.id)).map((g) => g.id)), [front, couple?.id]);
  return (
    <View style={[s.fill, { backgroundColor: t.ground }]}>
      <StatusBar style={t.night ? 'light' : 'dark'} animated />
      <Fibre />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: inset.top + 14, paddingBottom: DOCK_H + inset.bottom + 40, gap: 34 }}>
        <Ink kind="hello" style={s.title}>
          Together
        </Ink>
        {going.length ? (
          <View style={s.going}>
            {going.slice(0, every ? going.length : FEW).map((x) => {
              const { g, who, at } = x;
              const c = t[who === 'me' ? 'butter' : 'cream'];
              const now = whatNow(x, moves, uid, them.name);
              return (
                <Press key={g.id} label={`${gameOf(g.d.g)?.name}. ${now}`} onPress={() => enter(`/play/${g.id}`)} style={[s.table, { backgroundColor: c.bg }, rest(t, who === 'me' ? 2 : 1)]}>
                  <View style={s.under}>
                    <Fibre card strength={0.8} />
                  </View>
                  <Cover id={g.d.g as GameId} size={52} />
                  <View style={s.words}>
                    <Ink kind="h3" color={c.ink}>
                      {gameOf(g.d.g)?.name}
                    </Ink>
                    <Ink kind="small" color={c.ink}>
                      {now}{g.d.g === 'draw' ? '' : g.d.stake ? `, for ${g.d.stake}` : `, ${ago(at)}`}
                    </Ink>
                  </View>
                </Press>
              );
            })}
            {going.length > FEW ? <Stitched title={every ? 'Only the first ones' : `And ${going.length - FEW} more`} color={t.soft} onPress={() => { feel.paper(); setEvery(!every); }} /> : null}
          </View>
        ) : null}
        <View>
          <View style={s.head}>
            <Ink kind="h2">Play something</Ink>
            {score ? (
              <Ink kind="small" faint>
                You {score[0]}, {them.name} {score[1]}
              </Ink>
            ) : null}
          </View>
          <Cupboard onPick={begin} going={open} fresh={fresh} />
        </View>
        <Owed them={them} />
        {them.here ? <Deck key={couple?.id} /> : null}
        <Jar />
        <Wishes />
        {both.length ? (
          <View style={s.told}>
            <Ink kind="h2">What you told each other</Ink>
            {both.slice(0, 12).map((q) => (
              <Press key={q.id} label={q.text} onPress={() => openAnswer(q)} style={[s.q, { borderBottomColor: t.line }]}>
                <Ink>{q.text}</Ink>
              </Press>
            ))}
          </View>
        ) : null}
      </ScrollView>
      <UnderClock />
    </View>
  );
});
export default function Page() {
  return <Room><Together /></Room>;
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  title: { paddingHorizontal: 22, marginBottom: -10 },
  going: { paddingHorizontal: 22, gap: 12 },
  table: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 3 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  words: { flex: 1, gap: 1 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginHorizontal: 22, marginBottom: 10 },
  told: { paddingHorizontal: 22, gap: 2 },
  q: { paddingVertical: 11, borderBottomWidth: 1 },
});
