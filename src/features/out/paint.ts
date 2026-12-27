/**
 * Pictures for outside the app: widgets and notifications. A widget cannot use
 * our letters, our paper or our otters, but it can show a picture. So each one
 * is painted here, whole, and handed over.
 *
 * Painted without the graphics chip: on an iPhone nothing may touch it while the
 * app is in the background, and that is exactly when most of these are made.
 */
import { AlegreyaSans_800ExtraBold } from '@expo-google-fonts/alegreya-sans/800ExtraBold';
import { LaBelleAurore_400Regular } from '@expo-google-fonts/la-belle-aurore/400Regular';
import { Molle_400Regular_Italic } from '@expo-google-fonts/molle/400Regular_Italic';
import { YesevaOne_400Regular } from '@expo-google-fonts/yeseva-one/400Regular';
import { BlurStyle, ClipOp, FilterMode, ImageFormat, MipmapMode, PaintStyle, type SkCanvas, Skia, type SkImage, type SkTypefaceFontProvider, StrokeCap, TextAlign, TileMode } from '@shopify/react-native-skia';
import { Asset } from 'expo-asset';

import { type CardName, PAPERS } from '@/paper/palette';
import { paintOtter } from '@/paper/portrait';
import { type Cast, FeltOtter, OTTER_W } from '@/scene/FeltOtter';
import { loadPictures } from '@/scene/images';
import { lightAt } from '@/scene/light';

/* ----------------------------------------------------------- the paint box */

const files = new Map<number, Promise<Awaited<ReturnType<typeof Skia.Data.fromURI>>>>();
function data(src: number) {
  let p = files.get(src);
  if (!p) {
    p = (async () => {
      const asset = Asset.fromModule(src);
      if (!asset.localUri) await asset.downloadAsync();
      return Skia.Data.fromURI(asset.localUri ?? asset.uri);
    })();
    p.catch(() => files.delete(src));
    files.set(src, p);
  }
  return p;
}
const picture = async (src: number) => Skia.Image.MakeImageFromEncoded(await data(src));

type Face = 'Yeseva' | 'Sans' | 'Molle' | 'Aurore';
const FACES: Record<Face, number> = { Yeseva: YesevaOne_400Regular, Sans: AlegreyaSans_800ExtraBold, Molle: Molle_400Regular_Italic, Aurore: LaBelleAurore_400Regular };
let letters: Promise<SkTypefaceFontProvider> | undefined;
const loadLetters = () =>
  (letters ??= (async () => {
    const all = Skia.TypefaceFontProvider.Make();
    for (const [name, src] of Object.entries(FACES)) {
      const face = Skia.Typeface.MakeFreeTypeFaceFromData(await data(src));
      if (face) all.registerFont(face, name);
    }
    return all;
  })());

interface Say {
  face: Face;
  size: number;
  color: string;
  w: number;
  align?: 'left' | 'center' | 'right';
  lines?: number;
  /** Line height, as a multiple. */
  lead?: number;
}
type Letters = Awaited<ReturnType<typeof loadLetters>>;
const ALIGN = { left: TextAlign.Left, center: TextAlign.Center, right: TextAlign.Right };
/** Lays words out. Paint it where you like; its height is known before. */
function words(l: Letters, text: string, o: Say) {
  const p = Skia.ParagraphBuilder.Make({ textAlign: ALIGN[o.align ?? 'left'], maxLines: o.lines ?? 1, ellipsis: '…' }, l)
    .pushStyle({ color: Skia.Color(o.color), fontFamilies: [o.face], fontSize: o.size, heightMultiplier: o.lead ?? 1.1 })
    .addText(text)
    .pop()
    .build();
  p.layout(o.w);
  return p;
}
/** The largest size at which it still fits on its lines. */
function fitted(l: Letters, text: string, o: Say, least: number) {
  let { size } = o;
  while (size > least && words(l, text, { ...o, size, lines: 9 }).getHeight() > size * (o.lead ?? 1.1) * (o.lines ?? 1) * 1.12) size -= 2;
  return words(l, text, { ...o, size });
}

const fill = (color: string, alpha = 1) => {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setColor(Skia.Color(color));
  p.setAlphaf(alpha);
  return p;
};
const soft = (color: string, alpha: number, sigma: number) => {
  const p = fill(color, alpha);
  p.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true));
  return p;
};

/** The tooth of the paper, over whatever is there. */
function grain(c: SkCanvas, tooth: SkImage | null, w: number, h: number, strength = 1) {
  if (!tooth) return;
  const p = Skia.Paint();
  p.setAlphaf(strength);
  p.setShader(tooth.makeShaderOptions(TileMode.Repeat, TileMode.Repeat, FilterMode.Linear, MipmapMode.None, Skia.Matrix().scale(0.75, 0.75)));
  c.drawRect(Skia.XYWHRect(0, 0, w, h), p);
}

const CARD = require('#/assets/paper/card.png') as number;

async function paint(w: number, h: number, draw: (c: SkCanvas) => void, format = ImageFormat.JPEG): Promise<Uint8Array | undefined> {
  const surface = Skia.Surface.Make(Math.round(w), Math.round(h));
  if (!surface) return undefined;
  const c = surface.getCanvas();
  c.clear(Skia.Color('transparent'));
  draw(c);
  surface.flush();
  return surface.makeImageSnapshot().encodeToBytes(format, 90);
}

/** A felt otter, `size` wide, with its top left corner at x, y. */
async function otter(cast: Cast, hour?: number) {
  const get = await loadPictures(FeltOtter.needs(cast));
  const light = hour === undefined ? undefined : lightAt(hour, { rise: 6.2, set: 17.1 });
  return (c: SkCanvas, x: number, y: number, size: number, flip = false) => {
    c.save();
    c.translate(x + (flip ? size : 0), y);
    c.scale(((flip ? -1 : 1) * size) / OTTER_W, size / OTTER_W);
    paintOtter(c, get, cast, light);
    c.restore();
  };
}

/* ------------------------------------------------------------- the pictures */

export type Moment = 'dawn' | 'day' | 'dusk' | 'night';
const BAYS: Record<Moment, number> = { dawn: require('#/assets/out/bay-dawn.jpg'), day: require('#/assets/out/bay-day.jpg'), dusk: require('#/assets/out/bay-dusk.jpg'), night: require('#/assets/out/bay-night.jpg') };
const HOURS: Record<Moment, number> = { dawn: 6.5, day: 11, dusk: 17.2, night: 22 };
export const momentOf = (hour: number, { rise, set }: { rise: number; set: number }): Moment => (hour < rise - 0.6 || hour > set + 0.9 ? 'night' : hour < rise + 1.4 ? 'dawn' : hour > set - 1.4 ? 'dusk' : 'day');

/** How long you two have been swimming next to each other. */
export async function paintDays({ days, me, them, moment, w, h }: { days: number; me: Cast; /** Undefined while the place next to you is empty. */ them?: Cast; moment: Moment; w: number; h: number }) {
  const [l, bay, left, right] = [await loadLetters(), await picture(BAYS[moment]), await otter(me, HOURS[moment]), them && (await otter(them, HOURS[moment]))];
  const bright = moment === 'dawn' || moment === 'day';
  const ink = bright ? '#2F1B1B' : '#FFF3DF';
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

const TONES = PAPERS.day;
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
    const line = fill(t.ink, 0.36);
    line.setStyle(PaintStyle.Stroke);
    line.setStrokeWidth(h * 0.006);
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1), h * 0.05, h * 0.05), line);
    const dots = fill(t.ink, 0.42);
    dots.setStyle(PaintStyle.Stroke);
    dots.setStrokeWidth(h * 0.018);
    dots.setStrokeCap(StrokeCap.Round);
    dots.setPathEffect(Skia.PathEffect.MakeDash([0.1, h * 0.055], 0));
    c.drawLine(cut, h * 0.1, cut, h * 0.92, dots);

    const size1 = Math.min(h * 0.44, (cut * 1.5) / Math.max(2, big.length));
    words(l, big, { face: 'Yeseva', size: size1, w: cut, align: 'center', color: t.ink, lead: 1 }).paint(c, 0, h * 0.44 - size1 * 0.62);
    words(l, unit, { face: 'Sans', size: h * 0.082, w: cut, align: 'center', color: t.ink }).paint(c, 0, h * 0.44 + size1 * 0.46);
    const x = cut + h * 0.13;
    const room = w - x - h * 0.13;
    const head = fitted(l, title, { face: 'Yeseva', size: h * 0.17, w: room, color: t.ink, lines: 2, lead: 1.14 }, h * 0.11);
    head.paint(c, x, h * 0.13);
    fitted(l, when, { face: 'Sans', size: h * 0.088, w: room * 0.86, color: t.ink }, h * 0.062).paint(c, x, h * 0.165 + head.getHeight());
  });
}

/** How they are, on a stamp, with their words under it in their own hand. */
export async function paintStamp({ cast, tone, title, note, w, h }: { cast: Cast; tone: CardName; title: string; note?: string; w: number; h: number }) {
  const [l, tooth, face] = [await loadLetters(), await picture(CARD), await otter(cast)];
  // A cream stamp on cream paper would not be seen.
  const t = tone === 'cream' ? { bg: '#EFD9B8' } : TONES[tone];
  return paint(w, h, (c) => {
    c.drawRect(Skia.XYWHRect(0, 0, w, h), fill('#EADBC6'));
    grain(c, tooth, w, h, 1);
    const k = Math.min(w, h);
    const sh = h * (note ? 0.56 : 0.66);
    const sw = sh * 0.9;
    const [x, y] = [(w - sw) / 2, h * 0.075];
    c.save();
    c.rotate(-2.6, w / 2, y + sh / 2);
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
    const head = fitted(l, title, { face: 'Yeseva', size: k * 0.105, w: w * 0.9, align: 'center', color: TONES.ink }, k * 0.07);
    const top = y + sh + k * 0.045;
    head.paint(c, w * 0.05, top);
    if (note) fitted(l, note, { face: 'Aurore', size: k * 0.092, w: w * 0.84, align: 'center', color: TONES.soft, lines: 2, lead: 1.12 }, k * 0.075).paint(c, w * 0.08, top + head.getHeight() * 1.02);
  });
}

/** A print from the album, taped to the page. */
export async function paintPrint({ photo, caption, w, h }: { photo: Uint8Array | number; caption?: string; w: number; h: number }) {
  const [l, tooth] = [await loadLetters(), await picture(CARD)];
  const image = Skia.Image.MakeImageFromEncoded(typeof photo === 'number' ? await data(photo) : Skia.Data.fromBytes(photo));
  if (!image) return undefined;
  return paint(w, h, (c) => {
    c.drawRect(Skia.XYWHRect(0, 0, w, h), fill('#EADBC6'));
    grain(c, tooth, w, h, 1);
    const k = Math.min(w, h);
    const pw = k * 0.82;
    const ph = k * 0.8;
    const [x, y] = [(w - pw) / 2, (h - ph) / 2 + k * 0.012];
    const m = k * 0.042;
    const foot = k * (caption ? 0.135 : 0.06);
    c.save();
    c.rotate(-2.2, w / 2, h / 2);
    c.drawRect(Skia.XYWHRect(x, y, pw, ph), soft('#4A2418', 0.42, k * 0.016));
    c.drawRect(Skia.XYWHRect(x, y, pw, ph), fill('#FFFDF7'));
    const box = Skia.XYWHRect(x + m, y + m, pw - m * 2, ph - m - foot);
    // Cut to fit, never squeezed.
    const s = Math.max(box.width / image.width(), box.height / image.height());
    const [cw, ch] = [box.width / s, box.height / s];
    c.drawImageRectOptions(image, Skia.XYWHRect((image.width() - cw) / 2, (image.height() - ch) / 2, cw, ch), box, FilterMode.Linear, MipmapMode.Linear);
    if (caption) fitted(l, caption, { face: 'Aurore', size: k * 0.084, w: pw * 0.88, align: 'center', color: '#3A2422' }, k * 0.06).paint(c, x + pw * 0.06, y + ph - foot * 0.92);
    // A strip of tape, see-through, a little torn at both ends.
    c.save();
    c.translate(w / 2, y - k * 0.012);
    c.rotate(-3, 0, 0);
    const tape = Skia.PathBuilder.Make();
    const [tw, th] = [k * 0.27, k * 0.075];
    tape.moveTo(-tw / 2, -th / 2);
    tape.lineTo(tw / 2, -th / 2);
    for (let i = 1; i <= 6; i++) tape.lineTo(tw / 2 + (i % 2 ? k * 0.008 : 0), -th / 2 + (th * i) / 6);
    tape.lineTo(-tw / 2, th / 2);
    for (let i = 5; i >= 0; i--) tape.lineTo(-tw / 2 - (i % 2 ? k * 0.008 : 0), -th / 2 + (th * i) / 6);
    tape.close();
    c.drawPath(tape.build(), fill('#E4BE63', 0.72));
    c.restore();
    c.restore();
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
