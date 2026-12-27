/**
 * Pictures for outside the app: widgets and notifications. A widget cannot use
 * our letters, our paper or our otters, but it can show a picture. So each one
 * is painted here, whole, and handed over.
 *
 * A widget can be made any size. Every picture knows two ways to lie: upright
 * (2 by 2, 2 by 3, 4 by 4) and wide (4 by 2 and flatter). /lab/out shows them all.
 */
import { ClipOp, FilterMode, ImageFormat, MipmapMode, Skia } from '@shopify/react-native-skia';

import type { Drawing } from '@/data/types';
import type { CardName } from '@/paper/palette';
import type { Cast } from '@/scene/FeltOtter';

import type { Moment } from './turns';
import { CARD, data, fill, fitted, grain, keepsake, loadLetters, otter, paint, picture, sheet, soft, stroke, tape, TONES, wool, words } from './box';

/** Wider than this, and things lie next to each other instead of below. Words need more room than pictures. */
export const isWide = (w: number, h: number, from = 1.42) => w / h > from;
export const WORDY = 1.72;
/** The table everything lies on. */
const TABLE = '#EADBC6';

const BAYS: Record<Moment, number> = { dawn: require('#/assets/out/bay-dawn.jpg'), day: require('#/assets/out/bay-day.jpg'), dusk: require('#/assets/out/bay-dusk.jpg'), night: require('#/assets/out/bay-night.jpg') };
const HOURS: Record<Moment, number> = { dawn: 6.5, day: 11, dusk: 17.2, night: 22 };

/** How long you two have been swimming next to each other. */
export async function paintDays({ days, me, them, moment, w, h }: { days: number; me: Cast; /** Undefined while the place next to you is empty. */ them?: Cast; moment: Moment; w: number; h: number }) {
  const [l, bay, left, right] = [await loadLetters(), await picture(BAYS[moment]), await otter(me, HOURS[moment]), them && (await otter(them, HOURS[moment]))];
  const bright = moment === 'dawn' || moment === 'day';
  const ink = bright ? '#2F1B1B' : '#FFF3DF';
  if (isWide(w, h)) {
    const tooth = await picture(CARD);
    return paint(w, h, (c) => {
      // Of the bay, what is low: the houses, the quay, the water.
      const s = w / 856;
      if (bay) c.drawImageRectOptions(bay, Skia.XYWHRect(0, Math.max(0, 856 * 0.975 - h / s), 856, h / s), Skia.XYWHRect(0, 0, w, h), FilterMode.Linear, MipmapMode.None);
      const size = Math.min(h * 0.7, w * 0.27);
      const y = h - size * 0.74;
      const at = right ? [w * 0.6, w * 0.6 + size * 0.95] : [w * 0.72];
      for (const x of at) c.drawOval(Skia.XYWHRect(x - size * 0.4, h - size * 0.13, size * 0.8, size * 0.2), soft('#06222A', 0.4, size * 0.05));
      if (right) right(c, at[1] - size / 2, y, size);
      left(c, at[0] - size / 2, y, size);
      // The number on a label, because houses are no ground for writing.
      const [lw, lh] = [w * 0.38, h * 0.7];
      c.save();
      c.rotate(-2, w * 0.05 + lw / 2, h / 2);
      sheet(c, tooth, w * 0.05, (h - lh) / 2, lw, lh, '#FFFAF0', h);
      tape(c, w * 0.05 + lw / 2, (h - lh) / 2, h, -2);
      const text = !right ? 'Buongiorno' : days ? days.toLocaleString('en') : 'Day one';
      const big = right ? Math.min(lh * 0.52, (lw * 1.5) / Math.max(3, text.length)) : lw * 0.19;
      const under = !right ? 'the seat is free' : days > 1 ? 'days together' : days ? 'day together' : 'of everything';
      const mid = h / 2 - (big + lh * 0.2) / 2;
      fitted(l, text, { face: right ? 'Yeseva' : 'Molle', size: big, w: lw * (right ? 1 : 0.86), align: 'center', color: '#2F1B1B', lead: 1 }, 8).paint(c, w * 0.05 + (right ? 0 : lw * 0.07), mid);
      fitted(l, under, { face: 'Molle', size: lh * 0.165, w: lw * 0.84, align: 'center', color: '#B0223C', lead: 1 }, 8).paint(c, w * 0.05 + lw * 0.08, mid + big * 1.02);
      c.restore();
    });
  }
  return paint(w, h, (c) => {
    // The bay fills the page, a little higher on a tall one.
    const s = Math.max(w, h) / 856;
    if (bay) c.drawImageRectOptions(bay, Skia.XYWHRect(856 / 2 - w / s / 2, 856 - h / s, w / s, h / s), Skia.XYWHRect(0, 0, w, h), FilterMode.Linear, MipmapMode.None);
    const k = Math.min(w, h * 0.92);
    const size = k * 0.62;
    const y = h - size * 0.72;
    // Their shadows on the water keep them from floating.
    for (const x of right ? [0.29, 0.71] : [0.5]) c.drawOval(Skia.XYWHRect(w * 0.5 + (x - 0.5) * k * 0.98 - size * 0.4, h - size * 0.13, size * 0.8, size * 0.2), soft('#06222A', 0.4, size * 0.05));
    right?.(c, w * 0.5 + 0.21 * k * 0.98 - size / 2, y, size);
    left(c, w * 0.5 - (right ? 0.21 : 0) * k * 0.98 - size / 2, y, size);
    if (!right) return words(l, 'Buongiorno', { face: 'Molle', size: k * 0.17, w, align: 'center', color: ink, lead: 1 }).paint(c, 0, h * 0.09);
    // Like on Home: the first day is not a zero.
    const text = days ? days.toLocaleString('en') : 'Day one';
    const big = Math.min(k * 0.36, (k * 1.36) / Math.max(3, text.length));
    const top = Math.max(h * 0.035, (y - big * 1.45) * 0.42);
    const n = { face: 'Yeseva', size: big, w, align: 'center', lead: 1 } as const;
    if (!bright) words(l, text, { ...n, color: 'rgba(20,8,10,0.5)' }).paint(c, 0, top + big * 0.03);
    else words(l, text, { ...n, color: 'rgba(255,250,240,0.75)' }).paint(c, 0, top + big * 0.022);
    words(l, text, { ...n, color: ink }).paint(c, 0, top);
    words(l, days > 1 ? 'days together' : days ? 'day together' : 'of everything', { face: 'Molle', size: big * 0.3, w, align: 'center', color: ink, lead: 1 }).paint(c, 0, top + big * 0.98);
  });
}

/** Runs along the edge and bites out half circles, as a stamp has them. */
function perforated(x: number, y: number, w: number, h: number, r: number) {
  const path = Skia.PathBuilder.Make().addRect(Skia.XYWHRect(x, y, w, h)).build();
  const holes = Skia.PathBuilder.Make();
  const along = (n: number, at: (u: number) => [number, number]) => {
    for (let i = 0; i <= n; i++) holes.addCircle(...at(i / n), r);
  };
  const [nx, ny] = [Math.round(w / (r * 3.1)), Math.round(h / (r * 3.1))];
  along(nx, (u) => [x + w * u, y]);
  along(nx, (u) => [x + w * u, y + h]);
  along(ny, (u) => [x, y + h * u]);
  along(ny, (u) => [x + w, y + h * u]);
  return { path, holes: holes.build() };
}

/** The next date, as a ticket. Without one, an invitation to write one down. */
export async function paintTicket({ big, unit, title, when, tone, pair, w, h }: { big: string; unit: string; title: string; when: string; tone: CardName; pair: Cast[]; w: number; h: number }) {
  const [l, tooth, ...faces] = [await loadLetters(), await picture(CARD), ...(await Promise.all(pair.map((p) => otter(p))))];
  const t = TONES[tone];
  if (!isWide(w, h)) {
    return paint(w, h, (c) => {
      c.drawRect(Skia.XYWHRect(0, 0, w, h), fill(t.bg));
      const k = Math.min(w, h);
      const cut = h * 0.47;
      c.drawRect(Skia.XYWHRect(0, 0, w, cut), fill(t.line, 0.42));
      const size = k * 0.38;
      faces[1]?.(c, w - size * 0.98, h - size * 0.6, size);
      grain(c, tooth, w, h, 0.9);
      c.drawRRect(Skia.RRectXY(Skia.XYWHRect(k * 0.035, k * 0.035, w - k * 0.07, h - k * 0.07), k * 0.04, k * 0.04), stroke(t.ink, k * 0.0045, 0.36));
      c.drawLine(k * 0.08, cut, w - k * 0.06, cut, stroke(t.ink, k * 0.013, 0.42, [0.1, k * 0.04]));
      const size1 = Math.min(cut * 0.6, (w * 1.4) / Math.max(2, big.length));
      const y = (cut - size1 * 1.32) / 2;
      words(l, big, { face: 'Yeseva', size: size1, w, align: 'center', color: t.ink, lead: 1 }).paint(c, 0, y);
      words(l, unit, { face: 'Sans', size: k * 0.075, w, align: 'center', color: t.ink }).paint(c, 0, y + size1 * 1.05);
      const x = k * 0.09;
      const head = fitted(l, title, { face: 'Yeseva', size: k * 0.115, w: w - x * 2, color: t.ink, lines: h / w > 0.95 ? 3 : 2, lead: 1.12 }, k * 0.075);
      head.paint(c, x, cut + k * 0.045);
      fitted(l, when, { face: 'Sans', size: k * 0.066, w: w - x * 2 - (faces.length > 1 ? size * 0.72 : 0), color: t.ink, lines: 2 }, k * 0.05).paint(c, x, cut + k * 0.065 + head.getHeight());
    });
  }
  return paint(w, h, (c) => {
    c.drawRect(Skia.XYWHRect(0, 0, w, h), fill(t.bg));
    const cut = w * 0.335;
    // The stub is a shade darker, as if printed twice.
    c.drawRect(Skia.XYWHRect(0, 0, cut, h), fill(t.line, 0.42));
    // Both of you look over the edge of the ticket.
    const size = h * 0.62;
    faces[1]?.(c, w - size * 0.94, h - size * 0.6, size);
    faces[0]?.(c, w - size * 1.56, h - size * 0.56, size);
    grain(c, tooth, w, h, 0.9);
    // Fine lines round the edge, and the perforation.
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1), h * 0.05, h * 0.05), stroke(t.ink, h * 0.006, 0.36));
    c.drawLine(cut, h * 0.1, cut, h * 0.92, stroke(t.ink, h * 0.018, 0.42, [0.1, h * 0.055]));

    const size1 = Math.min(h * 0.44, (cut * 1.5) / Math.max(2, big.length));
    words(l, big, { face: 'Yeseva', size: size1, w: cut, align: 'center', color: t.ink, lead: 1 }).paint(c, 0, h * 0.44 - size1 * 0.62);
    fitted(l, unit, { face: 'Sans', size: h * 0.082, w: cut * 0.86, align: 'center', color: t.ink }, h * 0.05).paint(c, cut * 0.07, h * 0.44 + size1 * 0.46);
    const x = cut + h * 0.13;
    const room = w - x - h * 0.13;
    const head = fitted(l, title, { face: 'Yeseva', size: h * 0.17, w: room, color: t.ink, lines: title.length > 26 ? 3 : 2, lead: 1.12 }, h * 0.1);
    head.paint(c, x, h * 0.13);
    fitted(l, when, { face: 'Sans', size: h * 0.088, w: room * 0.86, color: t.ink }, h * 0.062).paint(c, x, h * 0.165 + head.getHeight());
  });
}

/** How they are, on a stamp, with their words next to it in their own hand. `heart`: a place to send a kiss back. */
export async function paintStamp({ cast, tone, title, note, heart, w, h }: { cast: Cast; tone: CardName; title: string; note?: string; heart?: boolean; w: number; h: number }) {
  const [l, tooth, face, love] = [await loadLetters(), await picture(CARD), await otter(cast), heart ? await keepsake('heart') : undefined];
  // A cream stamp on cream paper would not be seen.
  const t = tone === 'cream' ? { bg: '#EFD9B8' } : TONES[tone];
  const wide = isWide(w, h, WORDY);
  return paint(w, h, (c) => {
    c.drawRect(Skia.XYWHRect(0, 0, w, h), fill(TABLE));
    grain(c, tooth, w, h, 1);
    const k = Math.min(w, h);
    const sh = wide ? h * 0.8 : h * (note ? 0.56 : heart ? 0.6 : 0.66);
    const sw = Math.min(sh * 0.9, w * 0.8);
    const [x, y] = wide ? [h * 0.12, h * 0.1] : [(w - sw) / 2, h * 0.075];
    c.save();
    c.rotate(-2.6, x + sw / 2, y + sh / 2);
    const { path, holes } = perforated(x, y, sw, sh, k * 0.0145);
    c.save();
    c.clipPath(holes, ClipOp.Difference, true);
    c.drawPath(path, soft('#4A2418', 0.4, k * 0.012));
    c.drawPath(path, fill('#FFFDF7'));
    c.restore();
    const m = sw * 0.075;
    c.save();
    c.clipRect(Skia.XYWHRect(x + m, y + m, sw - m * 2, sh - m * 2), ClipOp.Intersect, true);
    c.drawRect(Skia.XYWHRect(x, y, sw, sh), fill(t.bg));
    const size = sw * 1.02;
    face(c, x + (sw - size) / 2, y + sh - size * 0.86, size);
    c.restore();
    c.restore();
    if (wide) {
      const [tx, tw] = [x + sw + h * 0.12, w - (x + sw) - h * 0.24];
      const head = fitted(l, title, { face: 'Yeseva', size: h * 0.17, w: tw, color: TONES.ink, lines: 2, lead: 1.12 }, h * 0.1);
      const said = note ? fitted(l, note, { face: 'Aurore', size: h * 0.145, w: tw * (heart ? 0.9 : 1), color: TONES.soft, lines: 2, lead: 1.14 }, h * 0.1) : undefined;
      const top = (h - head.getHeight() - (said ? said.getHeight() + h * 0.03 : 0)) / 2;
      head.paint(c, tx, top);
      said?.paint(c, tx, top + head.getHeight() + h * 0.03);
    } else {
      const head = fitted(l, title, { face: 'Yeseva', size: k * 0.105, w: w * (love ? 0.8 : 0.9), align: 'center', color: TONES.ink }, k * 0.065);
      const top = y + sh + k * 0.045;
      head.paint(c, w * (love ? 0.1 : 0.05), top);
      if (note) fitted(l, note, { face: 'Aurore', size: k * 0.092, w: w * (love ? 0.7 : 0.84), align: 'center', color: TONES.soft, lines: 2, lead: 1.12 }, k * 0.07).paint(c, w * (love ? 0.15 : 0.08), top + head.getHeight() * 1.02);
    }
    love?.(c, w - k * 0.115, h - k * 0.11, k * 0.17);
  });
}

type Shot = { photo: Uint8Array | number; caption?: string };
/**
 * Prints from the album, the newest first. Upright they lie in a little pile, wide next to each
 * other as if somebody had just laid them down.
 */
export async function paintPrints({ shots, w, h }: { shots: Shot[]; w: number; h: number }) {
  const [l, tooth] = [await loadLetters(), await picture(CARD)];
  const all = (await Promise.all(shots.slice(0, 3).map(async (s) => ({ caption: s.caption, image: Skia.Image.MakeImageFromEncoded(s.photo instanceof Uint8Array ? Skia.Data.fromBytes(s.photo) : await data(s.photo)) })))).filter((s) => s.image);
  if (!all.length) return undefined;
  const wide = isWide(w, h);
  return paint(w, h, (c) => {
    c.drawRect(Skia.XYWHRect(0, 0, w, h), fill(TABLE));
    grain(c, tooth, w, h, 1);
    const k = Math.min(w, h);
    const lay = (n: number, cx: number, cy: number, pw: number, ph: number, tilt: number, taped: boolean) => {
      const { image, caption } = all[n];
      const [x, y] = [cx - pw / 2, cy - ph / 2];
      const m = Math.min(pw, ph) * 0.052;
      const foot = Math.min(pw, ph) * (caption && taped ? 0.165 : 0.075);
      c.save();
      c.rotate(tilt, cx, cy);
      c.drawRect(Skia.XYWHRect(x, y, pw, ph), soft('#4A2418', 0.42, k * 0.016));
      c.drawRect(Skia.XYWHRect(x, y, pw, ph), fill('#FFFDF7'));
      const box = Skia.XYWHRect(x + m, y + m, pw - m * 2, ph - m - foot);
      // Cut to fit, never squeezed.
      const s = Math.max(box.width / image!.width(), box.height / image!.height());
      const [cw, ch] = [box.width / s, box.height / s];
      c.drawImageRectOptions(image!, Skia.XYWHRect((image!.width() - cw) / 2, (image!.height() - ch) * 0.42, cw, ch), box, FilterMode.Linear, MipmapMode.Linear);
      if (caption && taped) fitted(l, caption, { face: 'Aurore', size: foot * 0.64, w: pw * 0.88, align: 'center', color: '#3A2422' }, foot * 0.45).paint(c, x + pw * 0.06, y + ph - foot * 0.94);
      if (taped) tape(c, cx, y - k * 0.008, k);
      c.restore();
    };
    if (!wide) {
      // What lies underneath only looks out at the corners.
      const [pw, ph] = [w * 0.8, h * 0.8];
      if (all[2]) lay(2, w * 0.485, h * 0.515, pw, ph, 5.5, false);
      if (all[1]) lay(1, w * 0.515, h * 0.505, pw, ph, -6.5, false);
      lay(0, w / 2, h * 0.515, pw * 1.02, ph * 1.02, all[1] ? 1.4 : -2.2, true);
    } else if (all.length === 1) lay(0, w / 2, h * 0.52, Math.min(w * 0.8, h * 1.3), h * 0.82, -1.6, true);
    else {
      const n = all.length;
      const pw = Math.min(h * 0.86, (w * 0.98) / n);
      const tilt = [-3.4, 2.2, -1.4];
      for (let i = n - 1; i >= 0; i--) lay(i, w / 2 + (i - (n - 1) / 2) * ((w - pw) / Math.max(1, n - 0.72)), h * (0.52 + (i % 2) * 0.018), pw, h * 0.8, tilt[i], true);
    }
  });
}

/**
 * What your person wrote or drew for your home screen. Without a note, an empty sheet that says so.
 */
export async function paintNote({ from, ink, text, tone, cast, w, h }: { from: string; ink?: Drawing; text?: string; tone: CardName; cast: Cast; w: number; h: number }) {
  const [l, tooth, face, love] = [await loadLetters(), await picture(CARD), await otter(cast), ink || text ? await keepsake('heart') : undefined];
  const t = TONES[tone];
  return paint(w, h, (c) => {
    c.drawRect(Skia.XYWHRect(0, 0, w, h), fill(t.bg));
    grain(c, tooth, w, h, 1);
    const k = Math.min(w, h);
    const [sw, sh] = [w - k * 0.15, h - k * 0.17];
    const [x, y] = [(w - sw) / 2, (h - sh) / 2 + k * 0.015];
    // They look over the edge of what they wrote.
    const size = k * 0.3;
    c.save();
    c.rotate(-1.2, w / 2, h / 2);
    sheet(c, tooth, x, y, sw, sh, '#FFFAF0', k);
    tape(c, w * 0.5, y, k, -2.4);
    const foot = k * 0.15;
    const box = { x: x + k * 0.055, y: y + k * 0.065, w: sw - k * 0.11, h: sh - k * 0.1 - foot };
    const write = (s: string, at: typeof box, size0: number, color: string) => {
      const lines = Math.max(2, Math.floor(at.h / (size0 * 0.95)));
      const p = fitted(l, s, { face: 'Aurore', size: size0, w: at.w, align: 'center', color, lines, lead: 1.14 }, k * 0.065);
      p.paint(c, at.x, at.y + Math.max(0, (at.h - p.getHeight()) / 2));
    };
    if (ink && text) {
      const wide = isWide(w, h);
      if (wide) {
        wool(c, ink, box.x, box.y, box.w * 0.46, box.h);
        write(text, { ...box, x: box.x + box.w * 0.5, w: box.w * 0.5 }, k * 0.135, '#3A2422');
      } else {
        wool(c, ink, box.x, box.y, box.w, box.h * 0.64);
        write(text, { ...box, y: box.y + box.h * 0.66, h: box.h * 0.36 }, k * 0.1, '#3A2422');
      }
    } else if (ink) wool(c, ink, box.x, box.y, box.w, box.h);
    else write(text ?? `${from} can leave you a note here`, box, k * (text ? (text.length < 40 ? 0.15 : 0.12) : 0.115), text ? '#3A2422' : '#A98D7C');
    if (ink || text) words(l, from, { face: 'Aurore', size: k * 0.092, w: sw * 0.6, align: 'right', color: '#B0223C', lead: 1.1 }).paint(c, x + sw * 0.4 - (love ? k * 0.18 : k * 0.05), y + sh - foot * 0.86);
    c.restore();
    face(c, x - size * 0.02, h - size * 0.62, size);
    love?.(c, w - k * 0.135, h - k * 0.13, k * 0.16);
  });
}

/** Only the face, on nothing: the picture that comes with a notification. */
export async function paintFace(cast: Cast, size: number, tone?: CardName) {
  const face = await otter(cast);
  return paint(size, size, (c) => {
    if (tone) {
      c.clipPath(Skia.PathBuilder.Make().addCircle(size / 2, size / 2, size / 2).build(), ClipOp.Intersect, true);
      c.drawRect(Skia.XYWHRect(0, 0, size, size), fill(TONES[tone].bg));
    }
    const s = size * (tone ? 1.12 : 1.16);
    face(c, (size - s) / 2, size - s * 0.9, s);
  }, ImageFormat.PNG);
}

/** The photo they chose, round, with a thin edge of paper: who wrote to you. `photo` is a data address. */
export async function paintPhoto(photo: string, size: number) {
  const image = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBase64(photo.slice(photo.indexOf(',') + 1)));
  if (!image) return undefined;
  return paint(size, size, (c) => {
    const edge = size * 0.03;
    c.drawCircle(size / 2, size / 2, size / 2, fill('#FFFAF0'));
    c.clipPath(Skia.PathBuilder.Make().addCircle(size / 2, size / 2, size / 2 - edge).build(), ClipOp.Intersect, true);
    const k = Math.max(size / image.width(), size / image.height());
    const [w, h] = [image.width() * k, image.height() * k];
    // What is too tall goes at the bottom, never at the eyes.
    c.drawImageRectOptions(image, Skia.XYWHRect(0, 0, image.width(), image.height()), Skia.XYWHRect((size - w) / 2, (size - h) * 0.26, w, h), FilterMode.Linear, MipmapMode.Linear);
  }, ImageFormat.PNG);
}
