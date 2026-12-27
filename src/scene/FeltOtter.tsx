/** A felt otter, built from photographed parts so each one can move. */
import { Circle, Group, Path, RadialGradient, Skia, type SkImage, type Transforms3d, vec } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { type SharedValue, useDerivedValue } from 'react-native-reanimated';

import type { Coat, Dye, Wear } from '@/data/look';

import type { Pictures } from './images';
import { COATS, DYES, type Light, PINK } from './light';
import { type Dyes, Sprite } from './Sprite';
import type { SpriteName } from './sprites';

export type EyesName = 'dot' | 'happy' | 'sleep' | 'hearts' | 'sparkle' | 'teary' | 'side' | 'wink' | 'swirl' | 'flat' | 'wide' | 'teary_sad' | 'wide_up' | 'flat_angry' | 'flat_sad' | 'sleep_sad';
export type MouthName = 'w' | 'smile' | 'open' | 'frown' | 'wavy' | 'o' | 'tongue' | 'kiss' | 'pout' | 'teeth';

export interface Cast {
  coat: Coat;
  wear: Wear;
  dye: Dye;
  eyes: EyesName;
  mouth: MouthName;
  /** 0 none, 1 a little, 2 very */
  blush: 0 | 1 | 2;
}

/** The full picture every part was cut from. */
export const OTTER_W = 600;
export const OTTER_H = 620;
const ARMS = [0, 1, 2, 3, 4, 5].map((i) => `otter_arm${i}` as SpriteName);
/** Eyes that can blink. The others are already closed, or made of something else. */
const BLINKS: EyesName[] = ['dot', 'sparkle', 'teary', 'side', 'wide', 'teary_sad', 'wide_up'];

interface Props {
  cast: Cast;
  /** Middle of the otter, and the height of its waterline. */
  x: SharedValue<number>;
  y: number;
  size: number;
  light: Light;
  time: SharedValue<number>;
  reach: SharedValue<number>;
  hop: SharedValue<number>;
  get: Pictures;
  mirrored?: boolean;
}

export function FeltOtter({ cast, x, y, size, light, time, reach, hop, get, mirrored }: Props) {
  const f = size / OTTER_W;
  const seed = mirrored ? 2.1 : 0;
  const wool: Dyes = useMemo(() => ({ a: [...COATS[cast.coat].coat], b: [...COATS[cast.coat].cream], c: PINK }), [cast.coat]);
  const cloth: Dyes = useMemo(() => ({ a: [...DYES[cast.dye].main], b: [...DYES[cast.dye].second], c: cast.wear === 'flower' ? [0.16, 0.30, 0.10] : cast.wear === 'daisies' ? [0.86, 0.55, 0.10] : [0.74, 0.45, 0.17] }), [cast.dye, cast.wear]);

  const whole = useDerivedValue(() => {
    const t = time.get();
    return [{ translateX: x.get() }, { translateY: y + Math.sin(t * 1.15 + seed) * 2.6 - hop.get() * size * 0.09 }, { rotate: Math.sin(t * 0.8 + seed) * 0.022 }, { scaleX: mirrored ? -f : f }, { scaleY: f * (1 + 0.012 * Math.sin(t * 1.9 + seed) + hop.get() * 0.03) }, { translateX: -OTTER_W / 2 }, { translateY: -OTTER_H * 0.60 }] as Transforms3d;
  });
  // Where the wool meets the water: two soft rings that widen and fade.
  const useRing = (phase: number) => {
    const u = useDerivedValue(() => (time.get() * 0.34 + phase + seed * 0.13) % 1);
    const o = useDerivedValue(() => Math.sin(Math.PI * u.get()) * 0.5);
    const m = useDerivedValue(() => [{ translateX: x.get() }, { translateY: y + size * 0.30 }, { scaleX: 0.86 + 0.34 * u.get() }, { scaleY: 0.86 + 0.34 * u.get() }] as Transforms3d);
    return { o, m };
  };
  const [r1, r2] = [useRing(0), useRing(0.5)];
  const [rx, ry] = [size * 0.40, size * 0.105];
  const { backArc, frontArc } = useMemo(() => {
    const arc = (sweep: 0 | 1) => Skia.Path.MakeFromSVGString(`M${-rx} 0A${rx} ${ry} 0 0 ${sweep} ${rx} 0`)!;
    return { backArc: arc(1), frontArc: arc(0) };
  }, [rx, ry]);
  const foam = `rgba(${light.glint.map((v) => Math.round(v * 255)).join(',')},0.75)`;
  const deep = light.deep.map((v) => Math.round(v * 255)).join(',');
  const seat = useDerivedValue(() => [{ translateX: x.get() }, { translateY: y + size * 0.30 }, { scaleY: 0.30 }] as Transforms3d);
  const neck = vec(300, 372);
  const headT = useDerivedValue(() => {
    const t = time.get();
    return [{ rotate: Math.sin(t * 0.62 + seed * 2) * 0.034 + reach.get() * 0.05 }, { translateY: Math.sin(t * 1.15 + seed - 0.6) * 3 }] as Transforms3d;
  });
  const arms = ARMS.map(get);
  const arm = useDerivedValue(() => arms[Math.max(0, Math.min(5, Math.round(reach.get() * 5)))] ?? null) as SharedValue<SkImage | null>;

  const canBlink = BLINKS.includes(cast.eyes);
  const shut = useDerivedValue(() => (canBlink && (time.get() / 4.6 + seed * 0.7) % 1 < 0.032 ? 1 : 0));
  const eyes = `otter_eyes_${cast.eyes}` as SpriteName;
  const mouth = `otter_mouth_${cast.mouth}` as SpriteName;
  const part = (name: SpriteName, image = get(name) as Parameters<typeof Sprite>[0]['image'], dye = wool) => <Sprite name={name} image={image} light={light} dye={dye} flip={mirrored} />;
  const cheek = cast.blush === 2 ? 0.5 : cast.blush === 1 ? 0.26 : 0;

  return (
    <Group>
      <Group transform={seat}>
        <Circle cx={0} cy={0} r={size * 0.52}>
          <RadialGradient c={vec(0, 0)} r={size * 0.52} colors={[`rgba(${deep},0.62)`, `rgba(${deep},0.34)`, `rgba(${deep},0)`]} />
        </Circle>
      </Group>
      {[r1, r2].map((r, i) => (
        <Group key={i} transform={r.m} opacity={r.o}>
          <Path path={backArc} style="stroke" strokeWidth={1.5} color={foam} />
        </Group>
      ))}
      <Group transform={whole}>
        {part('otter_body')}
        {cast.wear === 'scarf' ? part('otter_wear_scarf', undefined, cloth) : null}
        <Group transform={headT} origin={neck}>
          {part('otter_head')}
          {cast.eyes !== 'dot' && cast.wear !== 'hearts' ? part(eyes) : null}
          {canBlink ? <Group opacity={shut}>{part('otter_eyes_sleep')}</Group> : null}
          {cast.mouth !== 'w' ? part(mouth) : null}
          {cheek
            ? [178, 422].map((cx) => (
                <Circle key={cx} cx={cx} cy={318} r={40}>
                  <RadialGradient c={vec(cx, 318)} r={40} colors={[`rgba(222,96,92,${cheek})`, `rgba(222,96,92,${cheek * 0.5})`, 'rgba(222,96,92,0)']} />
                </Circle>
              ))
            : null}
          {cast.wear !== 'none' && cast.wear !== 'scarf' ? part(`otter_wear_${cast.wear}` as SpriteName, undefined, cloth) : null}
        </Group>
        {part('otter_arm0', arm)}
      </Group>
      {[r1, r2].map((r, i) => (
        <Group key={i} transform={r.m} opacity={r.o}>
          <Path path={frontArc} style="stroke" strokeWidth={2} strokeCap="round" color={foam} />
        </Group>
      ))}
    </Group>
  );
}

FeltOtter.needs = (c: Cast): SpriteName[] => [
  'otter_body', 'otter_head', ...ARMS, 'otter_eyes_sleep',
  ...(c.eyes === 'dot' ? [] : [`otter_eyes_${c.eyes}` as SpriteName]),
  ...(c.mouth === 'w' ? [] : [`otter_mouth_${c.mouth}` as SpriteName]),
  ...(c.wear === 'none' ? [] : [`otter_wear_${c.wear}` as SpriteName]),
];
