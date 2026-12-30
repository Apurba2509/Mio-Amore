/** The men of carrom and the striker, painted once: for the board, where they are only copied from then on, and for the widget. */
import { PaintStyle, type SkCanvas, Skia, StrokeCap, TileMode } from '@shopify/react-native-skia';

import { HEART } from '../shapes';

export const GOLD = '#E9B94A';
const heart = () => Skia.Path.MakeFromSVGString(HEART)!;
const flat = (color: string, alpha = 1) => {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setColor(Skia.Color(color));
  p.setAlphaf(alpha);
  return p;
};
const thread = (color: string, w: number, alpha = 1, dash?: [number, number]) => {
  const p = flat(color, alpha);
  p.setStyle(PaintStyle.Stroke);
  p.setStrokeCap(StrokeCap.Round);
  p.setStrokeWidth(w);
  if (dash) p.setPathEffect(Skia.PathEffect.MakeDash(dash, 0));
  return p;
};

/** A button with its middle at x, y, sewn with two stitches. The queen is made of brass and has a heart. */
export function paintMan(c: SkCanvas, x: number, y: number, r: number, color: string, queen = false) {
  c.save();
  c.translate(x, y);
  c.scale(r / 24, r / 24);
  c.drawCircle(1.4, 2.8, 24, flat('#1A0A08', 0.26));
  c.drawCircle(0, 0, 24, flat(color));
  const shade = flat('#000000');
  shade.setShader(Skia.Shader.MakeRadialGradient({ x: -7, y: -10 }, 38, [Skia.Color('rgba(255,255,255,0.42)'), Skia.Color('rgba(255,255,255,0)'), Skia.Color('rgba(26,10,8,0.36)')], [0, 0.5, 1], TileMode.Clamp));
  c.drawCircle(0, 0, 24, shade);
  c.drawCircle(0, 0, 17, thread('#1A0A08', 2, 0.24));
  c.drawCircle(0, 0, 15.6, thread('#FFFFFF', 1.5, 0.34));
  if (queen) {
    c.translate(0, 1.4);
    c.scale(1.7, 1.7);
    c.drawPath(heart(), flat('#B0223C'));
  } else {
    for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) c.drawCircle(a, b, 2.8, flat('#1A0A08', 0.5));
    c.drawLine(-5, -5, 5, 5, thread('#FFF6E6', 2.7));
    c.drawLine(5, -5, -5, 5, thread('#FFF6E6', 2.7));
  }
  c.restore();
}
/** Larger, of ivory, with a seam in the colour of whoever strikes. */
export function paintStriker(c: SkCanvas, x: number, y: number, r: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(r / 32, r / 32);
  c.drawCircle(1.8, 3.6, 32, flat('#1A0A08', 0.3));
  c.drawCircle(0, 0, 32, flat('#FFFBF2'));
  c.drawCircle(0, 0, 31, thread('#C9B08E', 2));
  c.drawCircle(0, 0, 23, thread(color, 4.2, 1, [7, 5]));
  c.translate(0, 1.4);
  c.scale(1.75, 1.75);
  c.drawPath(heart(), flat(color));
  c.restore();
}
