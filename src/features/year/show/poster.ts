/** One picture of the whole year, to send to somebody or to keep: only numbers in it, nothing that was written. */
import { ClipOp, FilterMode, MipmapMode, Skia } from '@shopify/react-native-skia';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import type { Someone } from '@/data';
import { CARD, fill, fitted, grain, loadLetters, otter, paint, picture, sheet, soft, stroke, tape, words } from '@/features/out/box';
import type { Year } from '@/lib/year';

const NIGHT = require('#/assets/out/bay-night.jpg') as number;
/** As high as a story. */
export const [WIDE, HIGH] = [1080, 1920];

export function numbersOf(y: Year): [string, string][] {
  const sum = ([a, b]: readonly [number, number]) => a + b;
  const all: [number, string, string][] = [
    [y.days, 'day', 'days'], [sum(y.messages), 'message', 'messages'], [sum(y.kisses), 'kiss', 'kisses'], [y.prints, 'photo', 'photos'], [y.games.n, 'game', 'games'],
    [y.late, 'after midnight', 'after midnight'], [y.answers, 'question', 'questions'], [sum(y.letters), 'letter', 'letters'], [y.wishes, 'wish', 'wishes'],
  ];
  return all.filter(([n]) => n > 0).slice(0, 6).map(([n, one, more]) => [n.toLocaleString('en'), n === 1 ? one : more]);
}

async function draw(y: Year, me: Someone, them: Someone) {
  const [l, tooth, bay, left, right] = await Promise.all([loadLetters(), picture(CARD), picture(NIGHT), otter({ ...me.look, eyes: 'happy', mouth: 'smile', blush: 2 }, 21), otter({ ...them.look, eyes: 'happy', mouth: 'w', blush: 2 }, 21)]);
  const list = numbersOf(y);
  const rows = Math.ceil(list.length / 3);
  return paint(WIDE, HIGH, (c) => {
    c.drawRect(Skia.XYWHRect(0, 0, WIDE, HIGH), fill('#8E2036'));
    grain(c, tooth, WIDE, HIGH, 0.95);
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(38, 38, WIDE - 76, HIGH - 76), 22, 22), stroke('#F1CE86', 4.5, 0.85, [20, 14]));
    words(l, 'Our', { face: 'Molle', size: 138, w: WIDE, align: 'center', color: '#F1CE86', lead: 1 }).paint(c, 0, 104);
    words(l, String(y.year), { face: 'Yeseva', size: 286, w: WIDE, align: 'center', color: '#FFF3DF', lead: 1 }).paint(c, 0, 222);
    // The harbour as a print, and the two of you in front of it.
    const [px, py, pw, ph] = [96, 600, WIDE - 192, 640];
    c.save();
    c.rotate(-1.4, WIDE / 2, py + ph / 2);
    sheet(c, tooth, px - 26, py - 26, pw + 52, ph + 52, '#FFFDF7', WIDE);
    c.save();
    c.clipRect(Skia.XYWHRect(px, py, pw, ph), ClipOp.Intersect, true);
    const sh = (856 * ph) / pw;
    if (bay) c.drawImageRectOptions(bay, Skia.XYWHRect(0, 856 - sh - 40, 856, sh), Skia.XYWHRect(px, py, pw, ph), FilterMode.Linear, MipmapMode.None);
    const size = 470;
    const oy = py + ph - size * 0.76;
    for (const x of [0.285, 0.715]) c.drawOval(Skia.XYWHRect(px + pw * x - size * 0.4, py + ph - size * 0.15, size * 0.8, size * 0.2), soft('#04141C', 0.5, 22));
    right(c, px + pw * 0.715 - size / 2, oy, size, true);
    left(c, px + pw * 0.285 - size / 2, oy, size);
    c.restore();
    tape(c, WIDE / 2, py - 26, WIDE * 0.72, -2);
    c.restore();
    // The numbers, three in a row, with a seam between the rows. If there is only one row, it has the room for itself.
    const [big, little, high] = rows > 1 ? [104, 37, 1322] : [140, 46, 1396];
    const cell = (WIDE - 150) / Math.min(3, Math.max(1, list.length));
    list.forEach(([n, what], i) => {
      const x = 75 + (i % 3) * cell + (Math.floor(i / 3) === rows - 1 && list.length % 3 ? ((3 - (list.length % 3)) * cell) / 2 : 0) * (list.length > 3 ? 1 : 0);
      const top = high + Math.floor(i / 3) * 196;
      fitted(l, n, { face: 'Yeseva', size: big, w: cell - 16, align: 'center', color: '#FFF3DF', lead: 1 }, 40).paint(c, x + 8, top);
      words(l, what, { face: 'Sans', size: little, w: cell, align: 'center', color: '#F6C3B5', lead: 1 }).paint(c, x, top + big + 8);
    });
    if (rows > 1) c.drawLine(130, 1494, WIDE - 130, 1494, stroke('#F1CE86', 3.4, 0.6, [16, 12]));
    fitted(l, `${me.name} & ${them.name}`, { face: 'Aurore', size: 66, w: WIDE - 200, align: 'center', color: '#FFF3DF', lead: 1.1 }, 30).paint(c, 100, 1714);
    words(l, 'Mio Amore', { face: 'Molle', size: 40, w: WIDE, align: 'center', color: '#F1CE86', lead: 1 }).paint(c, 0, 1808);
  });
}

/** Paints it and lays it where it can be looked at and sent from. */
export async function makePoster(y: Year, me: Someone, them: Someone): Promise<string | undefined> {
  const bytes = await draw(y, me, them);
  if (!bytes) return undefined;
  if (Platform.OS === 'web') return URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'image/jpeg' }));
  const dir = new Directory(Paths.cache, 'show');
  if (!dir.exists) dir.create({ intermediates: true });
  const f = new File(dir, `our-${y.year}.jpg`);
  f.create({ overwrite: true });
  await f.write(bytes);
  return f.uri;
}
