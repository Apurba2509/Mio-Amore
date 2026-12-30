/**
 * The front page: what the newest version has brought. It opens once by itself for everybody who was here before,
 * and lies in their room afterwards. Set like a small newspaper: one thing on top, the others in two columns.
 */
import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { GAMES } from '@/content/games';
import { NEWS } from '@/content/news';
import { useHome, useLive, useThem, useToday } from '@/data';
import { yearNow } from '@/features/home/Feast';
import { toGlance } from '@/features/home/places';
import { Cover } from '@/features/together/Covers';
import { Book } from '@/features/year/Book';
import { feel } from '@/feel';
import { enter } from '@/lib/enter';
import { Fibre, Ink, Label, rest, Stitched, Tape, Thread, usePaper } from '@/paper/kit';
import { sheet } from '@/paper/Over';
import { Roll } from '@/paper/Roll';

import { CardsPicture, PrintsPicture, RocketsPicture } from './Pictures';
import { setTold, theyLack } from './state';

const away = (then: () => void) => () => {
  feel.paper();
  sheet.close();
  then();
};

/** The six boxes on one board. */
function Board({ w }: { w: number }) {
  const t = usePaper();
  const games = GAMES.filter((g) => NEWS.games.includes(g.id));
  const box = Math.floor((w - 16 - 5 * (games.length - 1)) / games.length);
  return (
    <View accessible accessibilityLabel={`New on the shelf: ${games.map((g) => g.name).join(', ')}`}>
      <View style={s.boxes}>
        {games.map((g, i) => (
          <View key={g.id} style={[s.box, { width: box, height: box * [1.14, 1.24, 1.1, 1.2, 1.12, 1.22][i % 6], backgroundColor: t[g.tone].bg, transform: [{ rotate: `${[-1, 1.2, -0.6, 0.8, -1.2, 0.6][i % 6]}deg` }] }, rest(t, 1)]}>
            <View style={s.under}>
              <Fibre card strength={0.7} />
            </View>
            <Cover id={g.id} size={box - 7} />
          </View>
        ))}
      </View>
      <View style={[s.top, { backgroundColor: t.night ? '#8A5E3F' : '#D8B081' }]} />
      <View style={[s.front, { backgroundColor: t.night ? '#6B452D' : '#C2935F', borderBottomColor: t.night ? '#4C2F1E' : '#A27443', boxShadow: `0px 4px 8px rgba(${t.shade},${t.night ? 0.5 : 0.22})` }]} />
    </View>
  );
}

function Piece({ picture, title, children, go, onGo }: { picture: ReactNode; title: string; children: string; go?: string; onGo?: () => void }) {
  return (
    <View style={s.piece}>
      {picture}
      <Ink kind="h3">{title}</Ink>
      <Ink kind="small" soft>
        {children}
      </Ink>
      {go && onGo ? <Stitched title={go} onPress={away(onGo)} /> : null}
    </View>
  );
}

function NewSheet() {
  const t = usePaper();
  const them = useThem();
  const home = useHome();
  const today = useToday();
  // Heard again when their phone says which version it has.
  useLive();
  const { width } = useWindowDimensions();
  const w = Math.min(width, 560) - 44;
  const col = Math.floor((w - 25) / 2);
  const year = home?.since ? yearNow(home.since, today) : undefined;
  const book = Number(today.slice(0, 4)) - (today.slice(5) < '07' ? 1 : 0);
  const cut = (tilt: number, node: ReactNode) => <View style={[s.cut, { transform: [{ rotate: `${tilt}deg` }] }, rest(t, 1)]}>{node}</View>;
  return (
    <Roll gap={20} foot={<Label title="To the new games" onPress={away(() => enter('/together'))} style={s.mid} />}>
      <View style={s.mast}>
        <Ink kind="label" faint center>
          Version {NEWS.v}
        </Ink>
        <Ink kind="hello" center>
          What is new
        </Ink>
        <Thread width={w} />
      </View>
      <View style={s.lead}>
        <Board w={w} />
        <Ink kind="h1" center>
          Six new games
        </Ink>
        <Ink soft center>
          Carrom, hand cricket, paper boats, Ludo, tug of war, and one where you draw a creature together. Live when you are both here, one after the other when not.
        </Ink>
      </View>
      <Thread width={w} />
      <View style={s.columns}>
        <View style={[s.column, { width: col }]}>
          <Piece picture={cut(-0.8, <RocketsPicture w={col} />)} title="Fireworks">
            {`On New Year’s Eve, on birthdays and on your own day: tap the sky. ${them.here ? them.name : 'Your person'} sees every rocket.`}
          </Piece>
          <Piece picture={cut(0.7, <CardsPicture w={col} />)} title="What shall we do?" go="To the cards" onGo={() => enter('/together')}>
            Swipe through things to do. Only what you both want is told.
          </Piece>
        </View>
        <Svg width={3} style={s.fold}>
          <Path d="M1.5 2V1200" stroke={t.line} strokeWidth={1.6} strokeDasharray="7 6" strokeLinecap="round" />
        </Svg>
        <View style={[s.column, { width: col }]}>
          <Piece picture={cut(1, <PrintsPicture w={col} />)} title="Right now" go="Show something" onGo={toGlance}>
            One photo a day from each of you. Theirs opens when yours is there.
          </Piece>
          <Piece picture={<View style={s.book}><Book year={book} w={col * 0.52} /></View>} title={`Our ${book}`} go={year ? 'Watch it' : undefined} onGo={() => enter(`/year?y=${year}`)}>
            Your whole year as a little show, from the first words to midnight.
          </Piece>
        </View>
      </View>
      {them.here && theyLack(NEWS.v) ? (
        <View style={[s.note, { backgroundColor: t.butter.bg }, rest(t, 1)]}>
          <View style={s.under}>
            <Fibre card strength={0.8} />
          </View>
          <Tape width={64} tilt={-3} style={s.tape} tone="cream" />
          <Ink kind="bold" color={t.butter.ink}>
            {them.name} still has the old version
          </Ink>
          <Ink color={t.butter.ink}>Send them the new file as well. Until then they do not see the new games.</Ink>
        </View>
      ) : null}
      <Ink kind="small" faint center>
        You find this page again in your room.
      </Ink>
    </Roll>
  );
}
export const openNew = () => {
  setTold();
  sheet.open(<NewSheet />);
};

const s = StyleSheet.create({
  mast: { gap: 2, alignItems: 'center' },
  mid: { alignSelf: 'center' },
  lead: { gap: 8 },
  boxes: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 5, paddingHorizontal: 8 },
  box: { alignItems: 'center', justifyContent: 'center', borderRadius: 2 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  top: { height: 5, marginHorizontal: 3, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  front: { height: 13, borderRadius: 2.5, borderBottomWidth: 2, marginBottom: 8 },
  columns: { flexDirection: 'row', justifyContent: 'space-between' },
  column: { gap: 26 },
  piece: { gap: 7 },
  cut: { borderRadius: 2 },
  book: { alignItems: 'center', paddingVertical: 4, transform: [{ rotate: '-3deg' }] },
  fold: { alignSelf: 'stretch' },
  note: { padding: 18, paddingTop: 20, gap: 4, borderRadius: 2, marginTop: 6 },
  tape: { position: 'absolute', top: -10, left: 24 },
});
