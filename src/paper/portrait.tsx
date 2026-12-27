/** Small pictures of the otters for stamps and lists, developed once and kept. */
import { ImageFormat, processUniforms, Skia, type SkCanvas, type SkSurface } from '@shopify/react-native-skia';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { type Cast, FeltOtter, OTTER_W } from '@/scene/FeltOtter';
import { loadPictures, type Pictures } from '@/scene/images';
import { COATS, DYES, type Light, lightAt, PINK } from '@/scene/light';
import { lamps, relit } from '@/scene/Sprite';
import { type SpriteName, SPRITES } from '@/scene/sprites';

/** A quiet studio: window on the left, one warm lamp. */
const studio: Light = { ...lightAt(12, { rise: 6, set: 18 }), amb: [0.62, 0.60, 0.60], left: [1.12, 1.02, 0.88], right: [0.30, 0.28, 0.26], back: [0.34, 0.28, 0.22], glow: 0 };

const kept = new Map<string, string>();
const busy = new Map<string, Promise<string>>();
let darkroom: SkSurface | undefined;

/** One otter at its own size (OTTER_W square), in any light. Also used for the widgets and notifications. */
export function paintOtter(canvas: SkCanvas, get: Pictures, c: Cast, light: Light = studio) {
  const wool = { a: [...COATS[c.coat].coat] as [number, number, number], b: [...COATS[c.coat].cream] as [number, number, number], c: PINK };
  const cloth = { a: [...DYES[c.dye].main] as [number, number, number], b: [...DYES[c.dye].second] as [number, number, number], c: (c.wear === 'flower' ? [0.16, 0.3, 0.1] : c.wear === 'daisies' ? [0.86, 0.55, 0.1] : [0.74, 0.45, 0.17]) as [number, number, number] };
  const e = relit();
  const part = (name: SpriteName, dye = wool) => {
    const image = get(name);
    const s = SPRITES[name];
    if (!image) return;
    const p = Skia.Paint();
    p.setAntiAlias(true);
    p.setShader(e.makeShaderWithChildren(processUniforms(e, lamps(light, name, { dye }) as never), [image.makeShaderOptions(3, 3, 1, 0)]));
    canvas.save();
    canvas.translate(s.x, s.y);
    canvas.drawRect(Skia.XYWHRect(0, 0, s.w, s.h), p);
    canvas.restore();
  };
  part('otter_body');
  if (c.wear === 'scarf') part('otter_wear_scarf', cloth);
  part('otter_head');
  if (c.eyes !== 'dot' && c.wear !== 'hearts') part(`otter_eyes_${c.eyes}` as SpriteName);
  if (c.mouth !== 'w') part(`otter_mouth_${c.mouth}` as SpriteName);
  if (c.blush) {
    for (const x of [178, 422]) {
      const p = Skia.Paint();
      const a = c.blush === 2 ? 0.5 : 0.26;
      p.setShader(Skia.Shader.MakeRadialGradient({ x, y: 318 }, 40, [Skia.Color(`rgba(222,96,92,${a})`), Skia.Color('rgba(222,96,92,0)')], null, 0));
      canvas.drawCircle(x, 318, 40, p);
    }
  }
  if (c.wear !== 'none' && c.wear !== 'scarf') part(`otter_wear_${c.wear}` as SpriteName, cloth);
  part('otter_arm0');
}

/** Head and shoulders, `px` wide, as something an <Image> can show. */
async function develop(cast: Cast, px: number, crop: 'bust' | 'face'): Promise<string> {
  const get = await loadPictures(FeltOtter.needs(cast));
  // The whole head fits, and the camera steps back for a tall hat. A hat that is
  // cut off flat looks like a mistake, however small the picture is.
  const hat = cast.wear === 'none' || cast.wear === 'scarf' ? 99 : SPRITES[`otter_wear_${cast.wear}` as SpriteName].y;
  const top = crop === 'bust' ? Math.min(46, hat - 12) : Math.min(90, hat - 8);
  const w = crop === 'bust' ? 496 + (46 - top) : 432 + (90 - top);
  const [x, y] = [(OTTER_W - w) / 2, top];
  // One darkroom for all of them. A new one each time would use up the few
  // graphics contexts a browser allows, and the sea behind would go blank.
  darkroom ??= Skia.Surface.MakeOffscreen(OTTER_W, OTTER_W) ?? undefined;
  if (!darkroom) return '';
  const canvas = darkroom.getCanvas();
  canvas.clear(Skia.Color('transparent'));
  canvas.save();
  canvas.scale(px / w, px / w);
  canvas.translate(-x, -y);
  paintOtter(canvas, get, cast);
  canvas.restore();
  darkroom.flush();
  const image = darkroom.makeImageSnapshot(Skia.XYWHRect(0, 0, px, px));
  return `data:image/webp;base64,${image.encodeToBase64(ImageFormat.WEBP, 92)}`;
}

const keyOf = (cast: Cast, px: number, crop: string) => JSON.stringify([cast, px, crop]);
const sharpness = (size: number) => Math.min(OTTER_W, Math.ceil(size * 3));

/** Develop pictures before anyone asks for them, one at a time, so nothing stutters. */
export async function warmPortraits(casts: Cast[], size: number, crop: 'bust' | 'face' = 'bust') {
  const px = sharpness(size);
  for (const cast of casts) {
    const key = keyOf(cast, px, crop);
    if (kept.has(key) || busy.has(key)) continue;
    const uri = await develop(cast, px, crop).catch(() => '');
    if (uri) kept.set(key, uri);
    await new Promise((r) => setTimeout(r, 40));
  }
}

export function usePortrait(cast: Cast, size = 96, crop: 'bust' | 'face' = 'bust'): string | undefined {
  const px = sharpness(size);
  const key = keyOf(cast, px, crop);
  // Whoever changes clothes is not gone meanwhile: the last picture stays until the new one is there.
  const [last, setLast] = useState<string>();
  const now = kept.get(key);
  useEffect(() => {
    if (kept.has(key)) return setLast(kept.get(key));
    let on = true;
    const p = busy.get(key) ?? develop(cast, px, crop);
    busy.set(key, p);
    p.then((uri) => {
      if (uri) kept.set(key, uri);
      if (on) setLast(uri);
    }).catch(() => {}).finally(() => busy.delete(key));
    return () => {
      on = false;
    };
    // The key describes the cast completely.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return now ?? last;
}

/** An otter's face, ready to stand on paper. */
export function Portrait({ cast, size, crop = 'bust' }: { cast: Cast; size: number; crop?: 'bust' | 'face' }) {
  const uri = usePortrait(cast, size, crop);
  return uri ? <Image source={{ uri }} style={{ width: size, height: size }} contentFit="contain" /> : <View style={{ width: size, height: size }} />;
}
