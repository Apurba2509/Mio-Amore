/** How a game goes, on one sheet. It comes by itself the first time, and later behind the question mark. */
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { type GameId, gameOf } from '@/content/games';
import { kv } from '@/data';
import { Cover } from '@/features/together/Covers';
import { buzz, feel } from '@/feel';
import { Fibre, Ink, Label, rest, usePaper } from '@/paper/kit';
import { isOpen, sheet } from '@/paper/Over';
import { Roll } from '@/paper/Roll';

function HowSheet({ g, them }: { g: GameId; them: string }) {
  const t = usePaper();
  const game = gameOf(g)!;
  return (
    <Roll>
      <View style={s.top}>
        <View style={[s.cover, { backgroundColor: t.cream.bg }, rest(t, 1)]}>
          <View style={s.under}>
            <Fibre card strength={0.8} />
          </View>
          <Cover id={g} size={74} />
        </View>
        <View style={s.words}>
          <Ink kind="label" faint>
            How it goes
          </Ink>
          <Ink kind="h1">{game.name}</Ink>
        </View>
      </View>
      {game.how.map((line, i) => (
        <View key={line} style={s.step}>
          <View style={s.number}>
            <Svg width={30} height={30} style={s.ring as never}>
              <Circle cx={15} cy={15} r={13} stroke={t.thread} strokeWidth={1.8} strokeDasharray="4.6 3.6" strokeLinecap="round" fill="none" />
            </Svg>
            <Ink kind="bold">{i + 1}</Ink>
          </View>
          <Ink style={s.line}>{line.replaceAll('{them}', them)}</Ink>
        </View>
      ))}
      <Label title="Let’s play" style={s.go} onPress={() => { feel.paper(); sheet.close(); }} />
    </Roll>
  );
}
const openHow = (g: GameId, them: string) => sheet.open(<HowSheet g={g} them={them} />);

export function HowMark({ g, them, first }: { g: GameId; them: string; /** Nobody has explained it on this phone yet, and it is a good moment. */ first: boolean }) {
  const t = usePaper();
  useEffect(() => {
    if (!first || kv.get(`knows:${g}`)) return;
    const f = setTimeout(() => {
      if (isOpen()) return;
      kv.set(`knows:${g}`, '1');
      openHow(g, them);
    }, 520);
    return () => clearTimeout(f);
  }, [first, g, them]);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="How it goes" hitSlop={10} onPressIn={() => buzz('tick')} onPress={() => { feel.paper(); openHow(g, them); }} style={({ pressed }) => [s.mark, pressed && s.dim]}>
      <Svg width={34} height={34} style={s.ring as never}>
        <Circle cx={17} cy={17} r={14.5} stroke={t.thread} strokeWidth={1.8} strokeDasharray="5 4" strokeLinecap="round" fill="none" />
      </Svg>
      <Ink kind="h3" maxFontSizeMultiplier={1}>
        ?
      </Ink>
    </Pressable>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  cover: { width: 92, height: 92, borderRadius: 3, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-2deg' }] },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  words: { flex: 1, gap: 2 },
  step: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  number: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', left: 0, top: 0 },
  line: { flex: 1, paddingTop: 4 },
  go: { alignSelf: 'center', marginTop: 6 },
  mark: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.6 },
});
