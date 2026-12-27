/**
 * The paint box for pictures outside the app: letters, paper, otters, wool, and a sheet to paint on.
 *
 * Painted without the graphics chip: on an iPhone nothing may touch it while the app is in the
 * background, and that is exactly when most of these are made.
 */
import { AlegreyaSans_800ExtraBold } from '@expo-google-fonts/alegreya-sans/800ExtraBold';
import { LaBelleAurore_400Regular } from '@expo-google-fonts/la-belle-aurore/400Regular';
import { Molle_400Regular_Italic } from '@expo-google-fonts/molle/400Regular_Italic';
import { YesevaOne_400Regular } from '@expo-google-fonts/yeseva-one/400Regular';
import { BlurStyle, ClipOp, FilterMode, ImageFormat, MipmapMode, PaintStyle, type SkCanvas, Skia, type SkImage, type SkTypefaceFontProvider, StrokeCap, StrokeJoin, TextAlign, TileMode } from '@shopify/react-native-skia';
import { Asset } from 'expo-asset';

import type { Drawing } from '@/data/types';
import { line, unpack } from '@/lib/ink';
import { KEEP, type KeepName } from '@/paper/keep';
import { PAPERS } from '@/paper/palette';
import { paintOtter } from '@/paper/portrait';
import { type Cast, FeltOtter, OTTER_W } from '@/scene/FeltOtter';
import { loadPictures } from '@/scene/images';
import { css, DYES, lightAt, type RGB } from '@/scene/light';

export type { SkCanvas };
export const TONES = PAPERS.day;

const files = new Map<number, Promise<Awaited<ReturnType<typeof Skia.Data.fromURI>>>>();
export function data(src: number) {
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
export const picture = async (src: number) => Skia.Image.MakeImageFromEncoded(await data(src));

type Face = 'Yeseva' | 'Sans' | 'Molle' | 'Aurore';
const FACES: Record<Face, number> = { Yeseva: YesevaOne_400Regular, Sans: AlegreyaSans_800ExtraBold, Molle: Molle_400Regular_Italic, Aurore: LaBelleAurore_400Regular };
let letters: Promise<SkTypefaceFontProvider> | undefined;
export const loadLetters = () =>
  (letters ??= (async () => {
    const all = Skia.TypefaceFontProvider.Make();
    for (const [name, src] of Object.entries(FACES)) {
      const face = Skia.Typeface.MakeFreeTypeFaceFromData(await data(src));
      if (face) all.registerFont(face, name);
    }
    return all;
  })());

export interface Say {
  face: Face;
  size: number;
  color: string;
  w: number;
  align?: 'left' | 'center' | 'right';
  lines?: number;
  /** Line height, as a multiple. */
  lead?: number;
}
export type Letters = Awaited<ReturnType<typeof loadLetters>>;
const ALIGN = { left: TextAlign.Left, center: TextAlign.Center, right: TextAlign.Right };
/** Lays words out. Paint it where you like; its height is known before. */
export function words(l: Letters, text: string, o: Say) {
  const p = Skia.ParagraphBuilder.Make({ textAlign: ALIGN[o.align ?? 'left'], maxLines: o.lines ?? 1, ellipsis: '…' }, l)
    .pushStyle({ color: Skia.Color(o.color), fontFamilies: [o.face], fontSize: o.size, heightMultiplier: o.lead ?? 1.1 })
    .addText(text)
    .pop()
    .build();
  p.layout(o.w);
  return p;
}
/** The largest size at which it still fits on its lines. */
export function fitted(l: Letters, text: string, o: Say, least: number) {
  let { size } = o;
  while (size > least && words(l, text, { ...o, size, lines: 9 }).getHeight() > size * (o.lead ?? 1.1) * (o.lines ?? 1) * 1.12) size -= 2;
  return words(l, text, { ...o, size });
}

export const fill = (color: string, alpha = 1) => {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setColor(Skia.Color(color));
  p.setAlphaf(alpha);
  return p;
};
export const soft = (color: string, alpha: number, sigma: number) => {
  const p = fill(color, alpha);
  p.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true));
  return p;
};

/** The tooth of the paper, over whatever is there. */
export function grain(c: SkCanvas, tooth: SkImage | null, w: number, h: number, strength = 1) {
  if (!tooth) return;
  const p = Skia.Paint();
  p.setAlphaf(strength);
  p.setShader(tooth.makeShaderOptions(TileMode.Repeat, TileMode.Repeat, FilterMode.Linear, MipmapMode.None, Skia.Matrix().scale(0.75, 0.75)));
  c.drawRect(Skia.XYWHRect(0, 0, w, h), p);
}

export const CARD = require('#/assets/paper/card.png') as number;

export async function paint(w: number, h: number, draw: (c: SkCanvas) => void, format = ImageFormat.JPEG): Promise<Uint8Array | undefined> {
  const surface = Skia.Surface.Make(Math.round(w), Math.round(h));
  if (!surface) return undefined;
  const c = surface.getCanvas();
  c.clear(Skia.Color('transparent'));
  draw(c);
  surface.flush();
  return surface.makeImageSnapshot().encodeToBytes(format, 88);
}

/** A felt otter, `size` wide, with its top left corner at x, y. */
export async function otter(cast: Cast, hour?: number) {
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

/** A thin line of ink, a seam, a rim. */
export const stroke = (color: string, width: number, alpha = 1, dash?: number[]) => {
  const p = fill(color, alpha);
  p.setStyle(PaintStyle.Stroke);
  p.setStrokeWidth(width);
  p.setStrokeCap(StrokeCap.Round);
  p.setStrokeJoin(StrokeJoin.Round);
  if (dash) p.setPathEffect(Skia.PathEffect.MakeDash(dash, 0));
  return p;
};

/** A sheet of paper that lies on something: its shadow first. */
export function sheet(c: SkCanvas, tooth: SkImage | null, x: number, y: number, w: number, h: number, color: string, k: number) {
  const r = Skia.RRectXY(Skia.XYWHRect(x, y, w, h), k * 0.008, k * 0.008);
  c.save();
  c.translate(0, k * 0.01);
  c.drawRRect(r, soft('#4A2418', 0.42, k * 0.016));
  c.restore();
  c.drawRRect(r, fill(color));
  c.save();
  c.clipRRect(r, ClipOp.Intersect, true);
  grainAt(c, tooth, x, y, w, h);
  c.restore();
}
function grainAt(c: SkCanvas, tooth: SkImage | null, x: number, y: number, w: number, h: number) {
  c.save();
  c.translate(x, y);
  grain(c, tooth, w, h, 0.85);
  c.restore();
}

/** A strip of tape, see-through, a little torn at both ends. Its middle is at x, y. */
export function tape(c: SkCanvas, x: number, y: number, k: number, tilt = -3, wide = 0.27) {
  c.save();
  c.translate(x, y);
  c.rotate(tilt, 0, 0);
  const p = Skia.PathBuilder.Make();
  const [tw, th] = [k * wide, k * 0.075];
  p.moveTo(-tw / 2, -th / 2);
  p.lineTo(tw / 2, -th / 2);
  for (let i = 1; i <= 6; i++) p.lineTo(tw / 2 + (i % 2 ? k * 0.008 : 0), -th / 2 + (th * i) / 6);
  p.lineTo(-tw / 2, th / 2);
  for (let i = 5; i >= 0; i--) p.lineTo(-tw / 2 - (i % 2 ? k * 0.008 : 0), -th / 2 + (th * i) / 6);
  p.close();
  c.drawPath(p.build(), fill('#E4BE63', 0.72));
  c.restore();
}

/** A felt keepsake, `size` wide, with its middle at x, y. */
export async function keepsake(name: KeepName) {
  const image = await picture(KEEP[name].day as unknown as number);
  return (c: SkCanvas, x: number, y: number, size: number) => {
    if (!image) return;
    const k = size / Math.max(image.width(), image.height());
    const [w, h] = [image.width() * k, image.height() * k];
    c.drawImageRectOptions(image, Skia.XYWHRect(0, 0, image.width(), image.height()), Skia.XYWHRect(x - w / 2, y - h / 2, w, h), FilterMode.Linear, MipmapMode.Linear);
  };
}

const dye = (c: string, ply: 'main' | 'second') => css((DYES[c as keyof typeof DYES] ?? DYES.cherry)[ply].map((v) => v ** 0.4545) as unknown as RGB);
/** The colour of a ball of wool. */
export const woolOf = (c: string) => dye(c, 'main');

/** A drawing in wool, as large as fits into the box. What is empty around it is left out. */
export function wool(c: SkCanvas, ink: Drawing, x: number, y: number, w: number, h: number, most = 1.6) {
  const all = ink.s.map((k) => ({ ...k, pts: unpack(k.p) }));
  let [l, t, r, b] = [1000, ink.h, 0, 0];
  for (const k of all) {
    for (let i = 0; i + 1 < k.pts.length; i += 2) {
      l = Math.min(l, k.pts[i] - k.b / 2);
      r = Math.max(r, k.pts[i] + k.b / 2);
      t = Math.min(t, k.pts[i + 1] - k.b / 2);
      b = Math.max(b, k.pts[i + 1] + k.b / 2);
    }
  }
  if (r <= l || b <= t) return;
  // A single small heart does not have to fill the whole sheet.
  const s = Math.min(w / (r - l), h / (b - t), (most * Math.min(w, h)) / 1000);
  c.save();
  c.translate(x + w / 2 - ((l + r) / 2) * s, y + h / 2 - ((t + b) / 2) * s);
  c.scale(s, s);
  for (const k of all) {
    const p = Skia.Path.MakeFromSVGString(line(k.pts));
    if (!p) continue;
    c.drawPath(p, stroke(dye(k.c, 'main'), k.b));
    c.drawPath(p, stroke(dye(k.c, 'second'), k.b * 0.34, 0.42, [k.b * 0.5, k.b * 0.9]));
  }
  c.restore();
}
