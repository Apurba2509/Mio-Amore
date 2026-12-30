/**
 * Design lab: every picture that is shown outside the app, in every shape a widget can have. /lab/out
 * ?save=http://127.0.0.1:8099 sends the samples for the phone's list of widgets to scripts/samples.py,
 * and with &all=1 every single one.
 */
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import type { Look } from '@/data/look';
import type { Drawing } from '@/data/types';
import { strikeOf } from '@/demo/aim';
import { type Board, paintGame } from '@/features/out/boards';
import { woolOf } from '@/features/out/box';
import { paintDays, paintFace, paintNote, paintPrints, paintStamp, paintTicket } from '@/features/out/paint';
import { momentOf } from '@/features/out/turns';
import { faceFor } from '@/features/home/casting';
import { Boats } from '@/games/boats';
import { Carrom } from '@/games/carrom';
import { Ludo } from '@/games/ludo';
import { Four, Pairs, Quilt, replay } from '@/games/rules';
import { pack } from '@/lib/ink';
import { Ink } from '@/paper/kit';

const url = (b?: Uint8Array) => {
  if (!b) return undefined;
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return `data:image/jpeg;base64,${btoa(s)}`;
};
const ME: Look = { coat: 'cocoa', wear: 'scarf', dye: 'marina' };
const THEM: Look = { coat: 'honey', wear: 'bow', dye: 'cherry' };
const me = { ...ME, eyes: 'dot', mouth: 'w', blush: 1 } as const;
const them = { ...THEM, eyes: 'happy', mouth: 'smile', blush: 2 } as const;
const looksAside = { ...THEM, eyes: 'side', mouth: 'w', blush: 2 } as const;

/** Two hearts and a line under them, as a finger would draw them. */
const around = (cx: number, cy: number, r: number) => Array.from({ length: 41 }, (_, i) => {
  const a = (i / 40) * Math.PI * 2;
  return [cx + r * Math.sin(a) ** 3, cy - r * (0.8125 * Math.cos(a) - 0.3125 * Math.cos(2 * a) - 0.125 * Math.cos(3 * a) - 0.0625 * Math.cos(4 * a))];
}).flat();
const HEARTS: Drawing = { h: 1060, s: [{ c: 'cherry', b: 44, p: pack(around(380, 400, 230)) }, { c: 'marina', b: 24, p: pack(around(690, 560, 140)) }, { c: 'basil', b: 24, p: pack([180, 850, 320, 800, 460, 860, 600, 800, 820, 850]) }] };

const A = 'a';
const B = 'b';
const colours = { [A]: woolOf('marina'), [B]: woolOf('cherry') };
const quilt = new Quilt([A, B], A);
for (const e of [0, 30, 5, 31, 1, 32, 6, 2, 33, 12, 40, 7, 36, 37, 11, 42, 14, 48, 22, 9, 26, 50, 17, 44, 3, 52, 28, 19]) quilt.play(e, quilt.turn);
const four = replay(new Four([A, B], A), [3, 3, 2, 4, 4, 2, 5, 1, 2, 3, 4, 5, 1].map((v, i) => ({ by: i % 2 ? B : A, v })));
const pairs = new Pairs([A, B], A, 7);
for (let n = 0; n < 5; n++) pairs.play([pairs.cards.indexOf(n * 2 - (n % 3)), pairs.cards.lastIndexOf(n * 2 - (n % 3))], pairs.turn);

const carrom = new Carrom([A, B], A);
let chance = 7;
for (let i = 0; i < 11; i++) carrom.play(strikeOf(carrom, 0.05, () => (chance = (chance * 16807) % 2147483647) / 2147483647), carrom.turn);
const ludo = new Ludo([A, B], A, 11);
for (let i = 0; i < 31; i++) ludo.play({ p: ludo.options()[0] ?? -1 }, ludo.turn);
const boats = new Boats([A, B], A);
const hidden = [{ at: 9, len: 4 }, { at: 22, len: 3, down: 1 as const }, { at: 33, len: 3 }, { at: 48, len: 2, down: 1 as const }, { at: 59, len: 2 }];
for (const u of [A, B]) boats.play({ boats: hidden }, u);
for (const at of [9, 10, 11, 12, 27, 44, 1, 2, 33, 36, 60, 63, 34, 5, 38, 48, 6, 7]) boats.play({ at }, boats.turn);

type Paint = (w: number, h: number) => Promise<Uint8Array | undefined>;
const sun = { rise: 6.2, set: 17.1 };
const swim = require('#/assets/demo/swim.jpg') as number;
const wheel = require('#/assets/demo/wheel.jpg') as number;
const dawn = require('#/assets/demo/dawn.jpg') as number;
const play = (board: Board | undefined, title: string, says: string, turn: 'me' | 'them'): Paint => (w, h) => paintGame({ board, title, says, turn, me: { ...ME, eyes: 'happy', mouth: 'smile', blush: 1 }, them: looksAside, colours, w, h });
const days = (hour: number, n: number, alone = false): Paint => (w, h) => paintDays({ days: n, me, them: alone ? undefined : them, moment: momentOf(hour, sun), w, h });

/** What the phone's own list of widgets shows before somebody is signed in. */
const SAMPLES: Record<string, [number, number, Paint]> = {
  widget_days: [520, 580, days(11, 496)],
  widget_note: [520, 580, (w, h) => paintNote({ from: 'Mia', ink: HEARTS, tone: 'marina', cast: looksAside, w, h })],
  widget_game: [520, 580, play({ kind: 'quilt', q: quilt }, 'The quilt', 'Your turn', 'me')],
  widget_stamp: [520, 580, (w, h) => paintStamp({ cast: { ...THEM, ...faceFor('cozy') }, tone: 'butter', title: 'Mia is cozy', note: 'rain on the window, chai in hand', heart: true, w, h })],
  widget_ticket: [960, 480, (w, h) => paintTicket({ big: '6', unit: 'more days', title: 'Gelato by the sea', when: 'Saturday, 2 January', tone: 'marina', pair: [me, them], w, h })],
  widget_print: [520, 580, (w, h) => paintPrints({ shots: [{ photo: swim, caption: 'our first swim' }, { photo: wheel }, { photo: dawn }], w, h })],
};
const ROWS: [string, Paint][] = [
  ['Days, day', days(11, 496)], ['Days, dusk', days(17, 1204)], ['Days, night', days(22, 20)], ['Days, first', days(6.4, 0)], ['Days, alone', days(11, 0, true)],
  ['Note, drawn', SAMPLES.widget_note[2]],
  ['Note, written', (w, h) => paintNote({ from: 'Mia', text: 'there is soup in the blue pot. i love you more than soup', tone: 'butter', cast: looksAside, w, h })],
  ['Note, both', (w, h) => paintNote({ from: 'Mia', text: 'you, yesterday', ink: HEARTS, tone: 'sage', cast: looksAside, w, h })],
  ['Note, empty', (w, h) => paintNote({ from: 'Mia', tone: 'blush', cast: looksAside, w, h })],
  ['Quilt', SAMPLES.widget_game[2]], ['Four', play({ kind: 'four', f: four }, 'Four in a row', 'Mia is thinking', 'them')], ['Faces', play({ kind: 'pairs', g: pairs, looks: [ME, THEM] }, 'Faces', 'Your turn', 'me')],
  ['Draw', play({ kind: 'draw', ink: HEARTS }, 'Mia drew it for you', 'What is it?', 'me')], ['Know', play({ kind: 'know' }, 'Do you know me?', 'Your turn', 'me')], ['No game', play(undefined, 'Shall we play?', '', 'me')],
  ['Carrom', play({ kind: 'carrom', c: carrom, flip: false }, 'Carrom', 'Your turn', 'me')], ['Ludo', play({ kind: 'ludo', l: ludo, flip: false }, 'Ludo', 'Mia is thinking', 'them')], ['Boats', play({ kind: 'boats', b: boats, me: A }, 'Paper boats', 'Your turn', 'me')],
  ['Cricket', play({ kind: 'cricket', mine: 24, theirs: 13, bats: 'them' }, 'Hand cricket', 'Choose a number', 'me')], ['Tug', play({ kind: 'tug', rounds: [0, 1] }, 'Tug of war', 'Take the rope', 'me')], ['Fold', play({ kind: 'fold', parts: 1 }, 'Head, belly, feet', 'Draw the belly', 'me')],
  ['Stamp', SAMPLES.widget_stamp[2]], ['Stamp, no words', (w, h) => paintStamp({ cast: { ...THEM, ...faceFor('missing') }, tone: 'marina', title: 'Mia misses you', heart: true, w, h })],
  ['Ticket', SAMPLES.widget_ticket[2]], ['Ticket, long', (w, h) => paintTicket({ big: '124', unit: 'more days', title: 'Two weeks in Portugal with the old camera and no plan', when: 'Friday, 30 April 2027', tone: 'butter', pair: [me, them], w, h })],
  ['Prints', SAMPLES.widget_print[2]], ['One print', (w, h) => paintPrints({ shots: [{ photo: wheel, caption: 'stuck at the top' }], w, h })],
];
const SIZES = [[176, 200], [160, 150], [368, 176], [250, 170], [368, 390]] as const;

export default function OutLab() {
  const { save, row, all: every } = useLocalSearchParams<{ save?: string; row?: string; all?: string }>();
  const [pics, setPics] = useState<{ uri?: string; w: number; h: number; ms: number; say: string }[]>([]);
  useEffect(() => {
    void (async () => {
      const add = async (w: number, h: number, say: string, p: Paint, k = 2.4) => {
        const t = performance.now();
        const bytes = await p(w * k, h * k);
        const ms = Math.round(performance.now() - t);
        setPics((all) => [...all, { uri: url(bytes), w, h, ms, say }]);
        return bytes;
      };
      const send = (name: string, b?: Uint8Array) => b && fetch(`${save}/${name}.jpg`, { method: 'POST', body: b as unknown as BodyInit });
      if (save && every) {
        for (const [i, [say, p]] of ROWS.entries()) for (const [j, [w, h]] of SIZES.entries()) await send(`${String(i).padStart(2, '0')}-${j}-${say}`, await p(w * 2, h * 2));
        return void (await send('zz-done', await paintFace(them, 64)));
      }
      if (save) {
        for (const [name, [w, h, p]] of Object.entries(SAMPLES)) await send(name, await add(w / 3, h / 3, name, p, 3));
        // The very first moment of any widget: the two of you, and no number that could be wrong.
        await send('wall_first', await add(200, 200, 'wall_first', play(undefined, 'Mio Amore', '', 'me'), 3));
        return;
      }
      for (const [say, p] of row ? ROWS.slice(Number(row), Number(row) + 5) : ROWS) for (const [w, h] of SIZES) await add(w, h, say, p);
      await add(80, 80, 'face', () => paintFace(them, 256));
    })().catch((e) => console.error(e));
  }, [every, row, save]);
  return (
    <ScrollView contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, padding: 14, backgroundColor: '#41545E' }}>
      {pics.map((p, i) => (
        <View key={i}>
          <Image source={{ uri: p.uri }} style={{ width: p.w, height: p.h, borderRadius: 22 }} contentFit="cover" />
          <Ink kind="tiny" color="#fff">{`${p.say}, ${p.ms} ms`}</Ink>
        </View>
      ))}
    </ScrollView>
  );
}
