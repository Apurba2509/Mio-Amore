/** Things for two: games, the jar, the wishes, and everything you have told each other so far. */
import { StatusBar } from 'expo-status-bar';
import { memo, useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GAMES, gameOf, type GameId } from '@/content/games';
import { QUESTIONS } from '@/content/questions';
import { useList, useSession, useThem } from '@/data';
import { openAnswer } from '@/features/home/sheets';
import { Room } from '@/features/Room';
import { Cover } from '@/features/together/Covers';
import { Jar } from '@/features/together/Jar';
import { Wishes } from '@/features/together/Wishes';
import { feel } from '@/feel';
import { goingOn, whatNow } from '@/games/going';
import { Owed } from '@/games/Stake';
import { startGame } from '@/games/useGame';
import { ago } from '@/lib/dates';
import { enter } from '@/lib/enter';
import { DOCK_H } from '@/paper/Dock';
import { Fibre, Ink, Press, rest, usePaper } from '@/paper/kit';
import { slip } from '@/paper/Over';
import type { CardName } from '@/paper/theme';
import { UnderClock } from '@/paper/UnderClock';

const TONES: Record<GameId | 'touch', CardName> = { gelato: 'butter', word: 'marina', quilt: 'sage', four: 'marina', draw: 'butter', pairs: 'blush', know: 'sage', touch: 'blush' };

const Together = memo(function Together() {
  const t = usePaper();
  const inset = useSafeAreaInsets();
  const { uid = '' } = useSession();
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
  const begin = (id: GameId | 'touch') => {
    if (!them.here) return slip({ keep: 'cup', title: 'It takes two', body: `Bring ${them.name} here first.` });
    feel.paper();
    if (id === 'touch') return enter('/touch');
    const open = games.find((g) => !g.d.over && g.d.g === id);
    // Only the first tap may start one.
    enter(() => `/play/${open?.id ?? startGame(id, uid)}`, `play ${id}`);
  };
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
            {going.slice(0, 4).map((x) => {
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
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.shelf}>
            {[{ id: 'touch' as const, name: 'Fingertips', line: 'Find each other on the glass.' }, ...GAMES].map((g, i) => {
              const c = t[TONES[g.id]];
              return (
                <Press key={g.id} label={`${g.name}. ${g.line}`} tilt={((i * 3) % 5) * 0.5 - 1} onPress={() => begin(g.id)} style={[s.box, { backgroundColor: c.bg }, rest(t, 1)]}>
                  <View style={s.under}>
                    <Fibre card strength={0.8} />
                  </View>
                  <Cover id={g.id} size={104} />
                  <Ink kind="h3" color={c.ink}>
                    {g.name}
                  </Ink>
                  <Ink kind="small" color={c.ink} style={s.line}>
                    {g.line}
                  </Ink>
                </Press>
              );
            })}
          </ScrollView>
        </View>
        <Owed them={them} />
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
  shelf: { paddingHorizontal: 22, paddingVertical: 8, gap: 16 },
  box: { width: 152, padding: 14, borderRadius: 3, gap: 4 },
  line: { opacity: 0.85 },
  told: { paddingHorizontal: 22, gap: 2 },
  q: { paddingVertical: 11, borderBottomWidth: 1 },
});
