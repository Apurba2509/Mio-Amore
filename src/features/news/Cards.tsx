/**
 * What is new, on small cards at the top of Home, for those who do not go looking for it. Each of them leaves as soon as
 * it was tried, wherever that was, or when somebody puts it away. After a few weeks the rest go by themselves.
 */
import { memo, type ReactNode, useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeOut, FadeOutUp } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { NEWS } from '@/content/news';
import { kv, useList, useSession, useToday } from '@/data';
import { toGlance } from '@/features/home/places';
import { Cover } from '@/features/together/Covers';
import { Book } from '@/features/year/Book';
import { buzz, feel } from '@/feel';
import { enter } from '@/lib/enter';
import { type CardName, Fibre, Ink, Press, rest, Stitched, usePaper } from '@/paper/kit';
import { useAwake } from '@/scene/clock';
import { GLIDE } from '@/theme';

import { openNew } from './Page';
import { CardsPicture, PrintsPicture, RocketsPicture } from './Pictures';
import { wasHere } from './state';

type Id = 'games' | 'rockets' | 'glance' | 'deck' | 'year';
/** Put away by hand. `knows` stays with the person. */
const PUT = 'knows:card:';

const [WIDE, PIC] = [298, 92];
/** They are tried on this very page. When all of them have burst, their card has done its work. */
const BURST = 5000;

function Small({ tone, tilt, picture, title, line, onPress, onAway }: { tone: CardName; tilt: number; picture: ReactNode; title: string; line: string; onPress: () => void; onAway: () => void }) {
  const t = usePaper();
  const c = t[tone];
  return (
    <Animated.View layout={GLIDE} exiting={FadeOutUp.duration(240)}>
      <Press label={`New: ${title}. ${line}`} tilt={tilt} onPress={onPress} style={[s.card, { backgroundColor: c.bg }, rest(t, 1)]}>
        <View style={s.under}>
          <Fibre card strength={0.8} />
        </View>
        <View style={s.picture}>{picture}</View>
        <View style={s.words}>
          <Ink kind="h3" color={c.ink} numberOfLines={2} style={s.title}>
            {title}
          </Ink>
          <Ink kind="small" color={c.ink} numberOfLines={3}>
            {line}
          </Ink>
        </View>
      </Press>
      <Pressable accessibilityRole="button" accessibilityLabel={`Put away: ${title}`} hitSlop={10} onPressIn={() => buzz('tick')} onPress={onAway} style={({ pressed }) => [s.away, pressed && s.dim]}>
        <Svg width={14} height={14} viewBox="0 0 14 14">
          <Path d="M2.4 2.6C5.6 5.4 8.4 8.6 11.6 11.6M11.4 2.4C8.6 5.4 5.4 8.4 2.6 11.6" stroke={c.ink} strokeOpacity={0.7} strokeWidth={2} strokeLinecap="round" fill="none" />
        </Svg>
      </Pressable>
    </Animated.View>
  );
}

/** Which of them are still to be tried, and how one is put away. */
export function useNewCards(here: boolean): { list: Id[]; putAway: (id: Id, quiet?: boolean) => void } {
  const { uid } = useSession();
  const glances = useList('glance');
  const decks = useList('deck');
  // Looked at again whenever this page is in front: whatever was tried in the meantime is gone.
  const front = useAwake();
  const [n, setN] = useState(0);
  const putAway = useCallback((id: Id, quiet?: boolean) => {
    if (!quiet) feel.paper();
    kv.set(PUT + id, '1');
    setN((x) => x + 1);
  }, []);
  const on = here && wasHere();
  const list = useMemo(() => {
    if (!on) return [];
    const tried: Record<Id, boolean> = {
      games: NEWS.games.some((g) => !!kv.get(`knows:${g}`)),
      rockets: !!kv.get('knows:rockets'),
      glance: glances.some((g) => g.by === uid),
      deck: decks.some((d) => d.by === uid && d.d.yes.length + d.d.no.length > 0),
      year: !!kv.get('knows:year'),
    };
    return (Object.keys(tried) as Id[]).filter((id) => !tried[id] && !kv.get(PUT + id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decks, front, glances, n, on, uid]);
  return { list, putAway };
}

export const NewCards = memo(function NewCards({ list, them, putAway, onRocket }: { list: Id[]; them: string; putAway: (id: Id, quiet?: boolean) => void; /** Sends a few up, just to see it. */ onRocket: () => void }) {
  const t = usePaper();
  const today = useToday();
  const year = Number(today.slice(0, 4)) - (today.slice(5) < '07' ? 1 : 0);
  const card = (id: Id, i: number) => {
    const tilt = [-0.8, 0.7, -0.4, 0.9, -0.7][i % 5];
    const p = { key: id, tilt, onAway: () => putAway(id) };
    switch (id) {
      case 'games': return <Small {...p} tone="butter" picture={<Cover id="carrom" size={PIC - 14} />} title="Six new games" line="Carrom, Ludo, hand cricket and three more, on the shelf." onPress={() => { feel.paper(); enter('/together'); }} />;
      case 'rockets': return <Small {...p} tone="marina" picture={<RocketsPicture w={PIC} />} title="Fireworks" line={`On New Year’s Eve and birthdays, for you and ${them}. Tap for one now.`} onPress={() => { onRocket(); setTimeout(() => putAway('rockets', true), BURST); }} />;
      case 'glance': return <Small {...p} tone="blush" picture={<PrintsPicture w={PIC} />} title="Right now" line={`One photo a day. ${them} sees yours, and you see theirs.`} onPress={() => { feel.paper(); toGlance(); }} />;
      case 'deck': return <Small {...p} tone="sage" picture={<CardsPicture w={PIC} />} title="What shall we do?" line="Swipe through ideas. Only what you both want is told." onPress={() => { feel.paper(); enter('/together'); }} />;
      case 'year': return <Small {...p} tone="cream" picture={<View style={s.book}><Book year={year} w={54} /></View>} title={`Our ${year}`} line="Your whole year as a little show. Best seen together." onPress={() => { feel.paper(); enter(`/year?y=${year}`); }} />;
    }
  };
  return (
    <Animated.View layout={GLIDE} exiting={FadeOut.duration(200)}>
      <View style={s.head}>
        <Ink kind="h2">What is new</Ink>
        <Stitched title="All of it" color={t.soft} onPress={() => { feel.paper(); openNew(); }} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
        {list.map(card)}
      </ScrollView>
    </Animated.View>
  );
});

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 22 },
  row: { gap: 14, paddingHorizontal: 22, paddingTop: 12, paddingBottom: 16 },
  card: { width: WIDE, minHeight: 104, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 12, paddingRight: 14, paddingVertical: 12, borderRadius: 3 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', borderRadius: 3, pointerEvents: 'none' },
  picture: { width: PIC, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, gap: 2 },
  title: { paddingRight: 14 },
  away: { position: 'absolute', right: 0, top: 0, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.4 },
  book: { transform: [{ rotate: '-4deg' }] },
});
