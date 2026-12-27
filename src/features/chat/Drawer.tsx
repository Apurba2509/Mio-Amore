/** What else you can send: a photo, your own otter pulling a face, a drawing, a folded note, or something for later. */
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { MOODS } from '@/content/moods';
import { type Someone, useMe } from '@/data';
import type { Day } from '@/data/types';
import { FACES } from '@/features/home/casting';
import { buzz, feel } from '@/feel';
import { addDays, dateOf, dayOf, shortDate } from '@/lib/dates';
import { Calendar } from '@/paper/Calendar';
import { LetterPaper, Pick, Shake } from '@/paper/forms';
import { Ink, Keep, Label, Press, usePaper } from '@/paper/kit';
import { sheet, slip } from '@/paper/Over';
import { Portrait } from '@/paper/portrait';

import { DoodlePad } from './Ink';
import { THINGS } from './look';
import { say, sayPhotos } from './send';

interface Ask {
  them: Someone;
  /** What it answers. */
  re?: string;
  onDone: () => void;
}

/** A crayon, an hourglass: drawn, because they are only small. */
const Crayon = () => (
  <Svg width={54} height={54} viewBox="0 0 54 54">
    <Path d="M12 40L34 10L44 17.4L22 47.4Z" fill="#C62A44" />
    <Path d="M34 10L41 3.4L46.6 7.6L44 17.4Z" fill="#E4808A" />
    <Path d="M16.2 34.4L26.2 41.8M29.6 16L39.8 23.2" stroke="#8E2036" strokeWidth={2} />
    <Path d="M6 49C14 46 18 52 27 48.4C35 45 38 51 47 47" stroke="#C62A44" strokeWidth={2.6} strokeLinecap="round" fill="none" />
  </Svg>
);
const Prints = () => (
  <Svg width={56} height={54} viewBox="0 0 56 54">
    <G transform="rotate(-9 22 28)">
      <Path d="M7 9H37V45H7Z" fill="#EADBC4" stroke="#CDB99E" strokeWidth={1} />
      <Path d="M10 12H34V34H10Z" fill="#6E9468" />
    </G>
    <G transform="rotate(8 34 28)">
      <Path d="M19 8H49V44H19Z" fill="#FFFBF2" stroke="#D9C6AC" strokeWidth={1} />
      <Path d="M22 11H46V33H22Z" fill="#3F78A0" />
      <Path d="M22 33V27C27 23 31 27 35 25C39 23 42 26 46 24V33Z" fill="#1C5A68" />
      <Circle cx={40} cy={16.6} r={3.2} fill="#F0C258" />
    </G>
  </Svg>
);
const Glass = () => (
  <Svg width={54} height={54} viewBox="0 0 54 54">
    <Path d="M14 8H40M14 46H40" stroke="#B98A52" strokeWidth={5} strokeLinecap="round" />
    <Path d="M17 10C17 20 24 22 25.4 27C24 32 17 34 17 44H37C37 34 30 32 28.6 27C30 22 37 20 37 10Z" fill="#DDEBF0" stroke="#7FA3B2" strokeWidth={1.8} />
    <Path d="M20.4 17C22 21.4 25.6 22.6 27 26.4C28.4 22.6 32 21.4 33.6 17ZM19.4 43C20.4 37.6 24.6 36.6 27 34.4C29.4 36.6 33.6 37.6 34.6 43Z" fill="#F0C258" />
    <Circle cx={27} cy={30} r={1} fill="#F0C258" />
  </Svg>
);

function Thing({ title, onPress, children }: { title: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <Press label={title} onPress={onPress} style={s.thing}>
      <View style={s.pic}>{children}</View>
      <Ink kind="tiny" soft center>
        {title}
      </Ink>
    </Press>
  );
}

function Drawer({ them, re, onDone }: Ask) {
  const me = useMe();
  const face = (id: string) => {
    buzz('light');
    say({ t: 'sticker', sticker: id }, { re });
    onDone();
    sheet.close();
  };
  const photos = (from: 'album' | 'camera') => {
    sheet.close();
    onDone();
    // The sheet is out of the way before the phone's own page slides in.
    setTimeout(() => void sayPhotos(from, re).catch(() => slip({ keep: 'camera', title: 'That did not work', body: 'Try once more.' })), 280);
  };
  const next = (node: React.ReactNode) => sheet.open(node);
  return (
    <View style={s.all}>
      <View style={s.things}>
        <Thing title="Photos" onPress={() => photos('album')}>
          <Prints />
        </Thing>
        <Thing title="Camera" onPress={() => photos('camera')}>
          <Keep name="camera" size={70} />
        </Thing>
        <Thing title="Draw" onPress={() => next(<DoodlePad to={them.name} onDone={(ink) => { say({ t: 'doodle', ink }, { re }); onDone(); sheet.close(); }} />)}>
          <Crayon />
        </Thing>
        <Thing title="Note" onPress={() => next(<NoteSheet them={them} re={re} onDone={onDone} />)}>
          <Keep name="letter" size={70} />
        </Thing>
        <Thing title="Later" onPress={() => next(<LaterSheet them={them} re={re} onDone={onDone} />)}>
          <Glass />
        </Thing>
      </View>
      <Ink kind="h3">You, right now</Ink>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.strip} contentContainerStyle={s.stripIn}>
        {MOODS.map((m) => (
          <Press key={m.id} label={`Send yourself, ${m.label.toLowerCase()}`} onPress={() => face(m.id)} style={s.face}>
            <Portrait cast={{ ...me.look, ...FACES[m.id] }} size={78} />
            <Ink kind="tiny" faint center>
              {m.label}
            </Ink>
          </Press>
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.strip} contentContainerStyle={s.stripIn}>
        {THINGS.map((k) => (
          <Press key={k} label={`Send ${k}`} onPress={() => face(k)} style={s.face}>
            <Keep name={k} size={82} />
          </Press>
        ))}
      </ScrollView>
    </View>
  );
}
export const openDrawer = (a: Ask) => sheet.open(<Drawer {...a} />);

function NoteSheet({ them, re, onDone }: Ask) {
  const [text, setText] = useState('');
  const [n, setN] = useState(0);
  return (
    <View style={s.all}>
      <Ink kind="h2">Passed under the table</Ink>
      <Shake n={n}>
        <LetterPaper value={text} onChange={setText} placeholder="psst," autoFocus max={400} />
      </Shake>
      <Label
        title="Fold it"
        style={s.main}
        onPress={() => {
          if (!text.trim()) {
            feel.oops();
            return setN(n + 1);
          }
          feel.paper();
          say({ t: 'note', text: text.trim() }, { re });
          onDone();
          sheet.close();
          void them;
        }}
      />
    </View>
  );
}

/** Written now, read then. It waits sealed on the server, and opens even when this phone is off. */
function LaterSheet({ them, re, onDone }: Ask) {
  const t = usePaper();
  const today = dayOf();
  const hour = new Date().getHours();
  const at = (d: Day, h: number) => {
    const x = dateOf(d);
    return new Date(x.getFullYear(), x.getMonth(), x.getDate(), h).getTime();
  };
  const [text, setText] = useState('');
  const [n, setN] = useState(0);
  const [when, setWhen] = useState<'tonight' | 'morning' | 'day'>(hour < 20 ? 'tonight' : 'morning');
  const [day, setDay] = useState<Day>(addDays(today, 1));
  const opens = when === 'tonight' ? at(today, 21) : when === 'morning' ? at(hour < 5 ? today : addDays(today, 1), 7) : at(day, 9);
  return (
    <View style={s.all}>
      <Ink kind="h2">Written now, read later</Ink>
      <Shake n={n}>
        <LetterPaper value={text} onChange={setText} placeholder="when you read this," max={600} />
      </Shake>
      <View style={s.picks}>
        {hour < 21 ? <Pick label="Tonight at nine" on={when === 'tonight'} onPress={() => setWhen('tonight')} /> : null}
        <Pick label="When they wake up" on={when === 'morning'} onPress={() => setWhen('morning')} />
        <Pick label="On a day" on={when === 'day'} onPress={() => setWhen('day')} />
      </View>
      {when === 'day' ? <Calendar value={day} onChange={setDay} from={addDays(today, 1)} /> : null}
      <Ink kind="small" color={t.soft}>
        {them.name} notices nothing until then.
      </Ink>
      <Label
        title="Put it aside"
        style={s.main}
        onPress={() => {
          if (!text.trim()) {
            feel.oops();
            return setN(n + 1);
          }
          feel.paper();
          say({ t: 'text', text: text.trim() }, { re, opens });
          onDone();
          sheet.close();
          slip({ keep: 'letter', title: 'It waits', body: `It arrives ${when === 'tonight' ? 'tonight at nine' : when === 'morning' ? 'at seven in the morning' : `on ${shortDate(day)} at nine`}, all by itself.` });
        }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  all: { gap: 14, paddingBottom: 14 },
  things: { flexDirection: 'row', justifyContent: 'space-between' },
  thing: { width: 68, alignItems: 'center' },
  pic: { width: 68, height: 70, alignItems: 'center', justifyContent: 'center' },
  strip: { marginHorizontal: -22, flexGrow: 0 },
  stripIn: { paddingHorizontal: 16, gap: 4 },
  face: { width: 82, alignItems: 'center' },
  picks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 8 },
  main: { alignSelf: 'center' },
});
