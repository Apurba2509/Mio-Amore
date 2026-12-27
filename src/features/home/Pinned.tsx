/**
 * A note for the other one's home screen: drawn or written, and it hangs there until the next one
 * covers it. On Home lies the one they left for me, for everybody who has no widget yet.
 */
import { memo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { type Someone, store, useDoc, useSession, useThem } from '@/data';
import type { Drawing } from '@/data/types';
import { DoodlePad, InkView } from '@/features/chat/Ink';
import { hangs } from '@/features/out/hang';
import { canPin, pin } from '@/features/out/pin';
import { buzz, feel } from '@/feel';
import { ago } from '@/lib/dates';
import { burst } from '@/paper/Burst';
import { LetterPaper, Pick, Shake } from '@/paper/forms';
import { Fibre, Ink, Label, rest, Stitched, Tape, usePaper } from '@/paper/kit';
import { sheet, slip } from '@/paper/Over';
import type { CardName } from '@/paper/theme';

const TONES: CardName[] = ['blush', 'butter', 'sage', 'marina'];
/** As much as can be read on a home screen in passing. */
const MOST = 120;

function PinSheet() {
  const t = usePaper();
  const them = useThem();
  const { uid } = useSession();
  const [how, setHow] = useState<'draw' | 'write'>('draw');
  const [text, setText] = useState('');
  const [tone, setTone] = useState<CardName>('blush');
  const [n, setN] = useState(0);
  const stick = (d: { ink?: Drawing; text?: string }) => {
    store.put('pinned', { ...d, tone }, { id: `pinned:${uid}` });
    feel.paper();
    buzz('success');
    sheet.close();
    burst({ kind: 'sparkles', n: 14 });
    slip({ keep: 'letter', title: `It is on its way to ${them.name}`, body: 'It hangs on their home screen until your next one covers it, and lies on their Home page.', ms: 5200 });
  };
  return (
    <View style={s.all}>
      <Ink kind="h1">For {them.name}’s home screen</Ink>
      <View style={s.how}>
        <Pick label="Draw" on={how === 'draw'} onPress={() => setHow('draw')} />
        <Pick label="Write" on={how === 'write'} onPress={() => setHow('write')} />
        <View style={s.gap} />
        {TONES.map((c, i) => (
          <Pressable key={c} accessibilityRole="radio" accessibilityLabel={`${c} ground`} accessibilityState={{ checked: tone === c }} hitSlop={6} onPress={() => { buzz('light'); setTone(c); }} style={[s.scrap, { backgroundColor: t[c].bg, borderColor: tone === c ? t.thread : t.line, transform: [{ rotate: `${(i % 3) * 5 - 5}deg` }, { translateY: tone === c ? -4 : 0 }] }]} />
        ))}
      </View>
      {how === 'draw' ? (
        <DoodlePad to={them.name} plain button="Stick it on" onDone={(ink) => stick({ ink })} />
      ) : (
        <>
          <Shake n={n}>
            <LetterPaper value={text} onChange={setText} placeholder="there is soup in the blue pot" autoFocus max={MOST} />
          </Shake>
          <Label
            title="Stick it on"
            style={s.main}
            onPress={() => {
              if (text.trim()) return stick({ text: text.trim() });
              feel.oops();
              setN(n + 1);
            }}
          />
        </>
      )}
    </View>
  );
}
export const openPin = () => sheet.open(<PinSheet />);

export const Pinned = memo(function Pinned({ width, them }: { width: number; them: Someone }) {
  const t = usePaper();
  const { uid, demo } = useSession();
  const theirs = useDoc('pinned', them.uid && `pinned:${them.uid}`);
  const mine = useDoc('pinned', uid && `pinned:${uid}`);
  const [hung, setHung] = useState(() => demo || !canPin() || hangs('Note'));
  const w = Math.min(width * 0.8, 320);
  return (
    <View style={s.section}>
      {theirs ? (
        <>
          <View style={s.head}>
            <Ink kind="h2">{them.name} left you a note</Ink>
            <Ink kind="small" faint>
              {ago(theirs.up)}
            </Ink>
          </View>
          <View style={[s.ground, { width, backgroundColor: t[theirs.d.tone].bg }, rest(t, 1)]}>
            <View style={s.under}>
              <Fibre card strength={0.9} />
            </View>
            <View style={[s.note, { width: w, backgroundColor: t.cream.bg }, rest(t, 2)]}>
              <View style={s.under}>
                <Fibre card strength={0.8} />
              </View>
              {theirs.d.ink ? <InkView key={theirs.up} ink={theirs.d.ink} width={w - 36} /> : null}
              {theirs.d.text ? (
                <Ink kind="hand" center color={t.cream.ink}>
                  {theirs.d.text}
                </Ink>
              ) : null}
              <Tape style={s.tape} tilt={-2.4} />
            </View>
          </View>
        </>
      ) : null}
      <View style={s.acts}>
        <Stitched title={theirs ? 'Leave one back' : mine ? `Another note for ${them.name}’s home screen` : `Leave a note on ${them.name}’s home screen`} onPress={openPin} />
        {theirs && !hung ? (
          <Stitched
            title="Hang it on yours"
            color={t.faint}
            onPress={() => {
              void pin('Note').then((ok) => (ok ? setHung(true) : slip({ keep: 'camera', title: 'Your phone wants you to do it', body: 'Hold a finger on an empty spot of your home screen, choose Widgets, then Mio Amore.', ms: 6500 })));
            }}
          />
        ) : null}
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  all: { gap: 14, paddingBottom: 10 },
  how: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  gap: { flex: 1 },
  scrap: { width: 26, height: 30, borderWidth: 1.6, borderRadius: 2 },
  main: { alignSelf: 'center', marginTop: 4 },
  section: { paddingHorizontal: 22, gap: 14 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 12 },
  ground: { alignItems: 'center', paddingVertical: 26, borderRadius: 3, transform: [{ rotate: '-0.6deg' }] },
  note: { paddingHorizontal: 18, paddingTop: 24, paddingBottom: 20, gap: 10, borderRadius: 2, alignItems: 'center', transform: [{ rotate: '1.4deg' }] },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  tape: { position: 'absolute', top: -13, alignSelf: 'center' },
  acts: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 18, rowGap: 10 },
});
