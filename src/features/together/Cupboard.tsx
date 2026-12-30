/** The shelf with the games. Every box stands on a board, with its name on the front edge below it. */
import { memo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { GAMES, type GameId, gameOf } from '@/content/games';
import { Fibre, Ink, Press, rest, usePaper } from '@/paper/kit';

import { Cover } from './Covers';

type Box = GameId | 'touch';
const FIRST: { id: Box; name: string; line: string } = { id: 'touch', name: 'Fingertips', line: 'Find each other on the glass.' };
const ACROSS = 3;
const GAP = 14;
/** Boxes are never all as high as each other. */
const TALL = [98, 104, 96, 102, 95, 100, 104, 97];

/** Hangs out of a box that nobody has looked into yet. */
function Flag() {
  const t = usePaper();
  return (
    <View style={[s.flag, { backgroundColor: t.cherry }, rest(t, 1)]}>
      <View style={s.under}>
        <Fibre card strength={0.7} />
      </View>
      <Ink kind="tiny" color={t.onCherry} maxFontSizeMultiplier={1.1}>
        new
      </Ink>
    </View>
  );
}

export const Cupboard = memo(function Cupboard({ onPick, going, fresh }: { onPick: (id: Box) => void; /** Games that lie open: their box is empty, so to speak. */ going: ReadonlySet<string>; /** Games that came with this version, and that I have not opened yet. */ fresh: ReadonlySet<string> }) {
  const t = usePaper();
  const { width } = useWindowDimensions();
  const all = [FIRST, ...GAMES];
  const w = Math.floor((Math.min(width, 560) - 44 - 20 - GAP * (ACROSS - 1)) / ACROSS);
  const rows = Array.from({ length: Math.ceil(all.length / ACROSS) }, (_, i) => all.slice(i * ACROSS, i * ACROSS + ACROSS));
  const wood = t.night ? { top: '#8A5E3F', front: '#6B452D', line: '#4C2F1E' } : { top: '#D8B081', front: '#C2935F', line: '#A27443' };
  return (
    <View style={s.all}>
      {rows.map((row, r) => (
        <View key={r}>
          <View style={s.row}>
            {row.map((g, i) => {
              const n = r * ACROSS + i;
              const c = t[g.id === 'touch' ? 'blush' : gameOf(g.id)!.tone];
              return (
                <Press key={g.id} label={`${g.name}${fresh.has(g.id) ? ', new' : ''}. ${g.line}${going.has(g.id) ? ' You are in the middle of one.' : ''}`} tilt={((n * 7) % 5) * 0.5 - 1} onPress={() => onPick(g.id)} style={[s.box, { width: w, height: TALL[n % TALL.length] * Math.max(1, w / 104), backgroundColor: c.bg }, rest(t, 1)]}>
                  <View style={s.under}>
                    <Fibre card strength={0.8} />
                  </View>
                  <View style={[s.lid, { borderColor: c.ink }]} />
                  <Cover id={g.id} size={Math.min(84, w - 14)} />
                  {fresh.has(g.id) ? <Flag /> : null}
                </Press>
              );
            })}
          </View>
          <View style={[s.top, { backgroundColor: wood.top }]} />
          <View style={[s.front, { backgroundColor: wood.front, borderBottomColor: wood.line, boxShadow: `0px 5px 9px rgba(${t.shade},${t.night ? 0.5 : 0.22})` }]}>
            <View style={s.under}>
              <Fibre card strength={0.9} />
            </View>
            {row.map((g) => (
              <Ink key={g.id} kind="small" center color={t.night ? '#FBEBD3' : '#3A2114'} numberOfLines={2} style={{ width: w }} maxFontSizeMultiplier={1.1}>
                {g.name}
              </Ink>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
});

const s = StyleSheet.create({
  all: { paddingHorizontal: 22, gap: 18 },
  // They stand on the board, whatever their height.
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: GAP, paddingHorizontal: 10, minHeight: 106 },
  box: { alignItems: 'center', justifyContent: 'center', borderRadius: 3 },
  lid: { position: 'absolute', left: 4, right: 4, top: 4, bottom: 4, borderWidth: 1, borderRadius: 2, opacity: 0.16 },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  flag: { position: 'absolute', right: -5, top: 9, paddingHorizontal: 8, paddingTop: 1, paddingBottom: 3, borderRadius: 1.5, transform: [{ rotate: '7deg' }] },
  top: { height: 6, marginHorizontal: 4, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  front: { flexDirection: 'row', alignItems: 'center', gap: GAP, minHeight: 40, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 3, borderBottomWidth: 2.5, overflow: 'visible' },
});
