/** Things you want to do together, pegged on a line. When one is done, it gets a date, and maybe a page in the album. */
import { memo, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { store, useDoc, useList } from '@/data';
import { addMemory } from '@/features/memories/sheets';
import { feel } from '@/feel';
import { dayOf, shortDate } from '@/lib/dates';
import { burst } from '@/paper/Burst';
import { Field, LetterPaper, Shake } from '@/paper/forms';
import { Fibre, Ink, Label, rest, Stitched, usePaper } from '@/paper/kit';
import { ask, sheet } from '@/paper/Over';
import type { CardName } from '@/paper/theme';

const TONES: CardName[] = ['butter', 'blush', 'sage', 'marina', 'cream'];
const IDEAS = ['Watch the sun come up', 'Cook something neither of us can', 'A train to somewhere we picked with closed eyes', 'Swim at night', 'Teach each other one song', 'A day without phones'];

const Peg = () => (
  <Svg width={12} height={30}>
    <Rect x={1.5} y={1} width={9} height={27} rx={2} fill="#C99F6C" />
    <Path d="M6 2V27M1.5 12H10.5" stroke="#8A6236" strokeWidth={1.4} />
  </Svg>
);

function WishSheet({ id }: { id?: string }) {
  const old = useDoc('wish', id);
  const [title, setTitle] = useState(old?.d.title ?? '');
  const [note, setNote] = useState(old?.d.note ?? '');
  const [n, setN] = useState(0);
  const [idea] = useState(() => IDEAS[Math.floor(Math.random() * IDEAS.length)]);
  const save = () => {
    if (!title.trim()) {
      feel.oops();
      return setN(n + 1);
    }
    store.put('wish', { ...old?.d, title: title.trim(), note: note.trim() || undefined, icon: '' }, { id: old?.id, at: old?.at });
    feel.paper();
    sheet.close();
  };
  return (
    <View style={s.sheet}>
      <Ink kind="h1">{old ? 'This wish' : 'What do you two want to do?'}</Ink>
      <Shake n={n}>
        <Field kind="h2" value={title} onChangeText={setTitle} placeholder={idea} maxLength={70} accessibilityLabel="Wish" />
      </Shake>
      <LetterPaper value={note} onChange={setNote} placeholder="where, when, with which ice cream" max={400} />
      {old && !old.d.done ? (
        <Label
          title="We did it"
          style={s.middle}
          onPress={async () => {
            store.edit<'wish'>(old.id, { done: dayOf(), title: title.trim() || old.d.title, note: note.trim() || undefined });
            sheet.close();
            feel.fanfare();
            burst({ kind: 'confetti' });
            setTimeout(async () => {
              if (await ask({ keep: 'camera', title: 'Is there a photo of it?', body: 'It would look good in the album.', yes: 'Tape it down', no: 'Not this time' })) void addMemory();
            }, 1300);
          }}
        />
      ) : (
        <Label title={old ? 'Save' : 'Peg it up'} onPress={save} style={s.middle} />
      )}
      {old ? (
        <View style={s.acts}>
          {!old.d.done ? <Stitched title="Save the words" onPress={save} /> : null}
          <Stitched
            title="Take it down"
            onPress={async () => {
              if (!(await ask({ title: `Take down “${old.d.title}”?`, yes: 'Take it down', no: 'Leave it' }))) return;
              store.drop(old.id);
              feel.paper();
              sheet.close();
            }}
          />
        </View>
      ) : null}
    </View>
  );
}
export const openWish = (id?: string) => sheet.open(<WishSheet id={id} />);

export const Wishes = memo(function Wishes() {
  const t = usePaper();
  const all = useList('wish');
  const list = useMemo(() => [...all].sort((a, b) => Number(!!a.d.done) - Number(!!b.d.done) || (a.d.done && b.d.done ? (a.d.done < b.d.done ? 1 : -1) : b.at - a.at)), [all]);
  const done = list.filter((w) => w.d.done).length;
  return (
    <View>
      <View style={s.head}>
        <Ink kind="h2">One day, we</Ink>
        <Stitched title="Peg up a wish" onPress={() => openWish()} />
      </View>
      {list.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
          <View style={[s.line, { backgroundColor: t.thread }]} />
          {list.map((w, i) => {
            const c = t[TONES[(w.id.charCodeAt(w.id.length - 1) + i) % 5]];
            return (
              <Pressable key={w.id} accessibilityRole="button" accessibilityLabel={`${w.d.title}${w.d.done ? ', done' : ''}`} onPress={() => openWish(w.id)} style={({ pressed }) => [s.pegged, { transform: [{ rotate: `${((i * 5) % 4) - 1.6 + (pressed ? 2 : 0)}deg` }] }]}>
                <View style={[s.note, { backgroundColor: c.bg, opacity: w.d.done ? 0.82 : 1 }, rest(t, 1)]}>
                  <View style={s.under}>
                    <Fibre card strength={0.8} />
                  </View>
                  <Ink kind="h3" color={c.ink} numberOfLines={4}>
                    {w.d.title}
                  </Ink>
                  {w.d.done ? (
                    <View style={[s.stamp, { borderColor: '#8E2036' }]}>
                      <Ink kind="tiny" color="#8E2036">
                        {shortDate(w.d.done)}
                      </Ink>
                    </View>
                  ) : null}
                </View>
                <View style={s.peg}>
                  <Peg />
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : (
        <Ink soft style={s.none}>
          Swim at night. Learn to dance. See snow. Peg it up, so it does not get lost.
        </Ink>
      )}
      {done ? (
        <Ink kind="small" faint style={s.none}>
          {done === 1 ? 'One of them is done already.' : `${done} of them are done already.`}
        </Ink>
      ) : null}
    </View>
  );
});

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginHorizontal: 22, marginBottom: 4 },
  row: { paddingHorizontal: 22, paddingTop: 8, paddingBottom: 18, gap: 16, alignItems: 'flex-start', minWidth: '100%' },
  line: { position: 'absolute', left: -200, right: -200, top: 20, height: 2 },
  pegged: { paddingTop: 16, transformOrigin: 'top' },
  peg: { position: 'absolute', top: 2, alignSelf: 'center' },
  note: { width: 138, minHeight: 132, padding: 14, paddingTop: 24, borderRadius: 2, justifyContent: 'space-between' },
  under: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  stamp: { alignSelf: 'flex-end', borderWidth: 1.6, borderRadius: 3, paddingHorizontal: 7, paddingVertical: 2, transform: [{ rotate: '-7deg' }], backgroundColor: 'rgba(255,250,240,0.7)' },
  none: { marginHorizontal: 22 },
  sheet: { gap: 16, paddingBottom: 14 },
  middle: { alignSelf: 'center' },
  acts: { flexDirection: 'row', justifyContent: 'space-between' },
});
