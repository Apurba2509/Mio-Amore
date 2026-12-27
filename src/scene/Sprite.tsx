/** One photographed miniature, lit by the hour. */
import { type AnimatedProp, Group, ImageShader, Rect, Shader, Skia, type SkImage, type Transforms3d } from '@shopify/react-native-skia';
import { memo } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import { DARK, type Light, PINK, type RGB } from './light';
import { RELIT } from './shaders';
import { type SpriteName, SPRITES } from './sprites';

let effect: ReturnType<typeof Skia.RuntimeEffect.Make> | undefined;
export const relit = () => (effect ??= Skia.RuntimeEffect.Make(RELIT))!;

export interface Dyes {
  a: RGB;
  b: RGB;
  c?: RGB;
}

/** The numbers the relighting shader wants. */
export function lamps(l: Light, name: SpriteName, o: { dye?: Dyes; flip?: boolean; haze?: number; glow?: number } = {}) {
  return {
    pan: SPRITES[name].pan,
    amb: l.amb, left: l.left, right: l.right, back: l.back,
    dyeA: o.dye?.a ?? [0, 0, 0], dyeB: o.dye?.b ?? [0, 0, 0], dyeC: o.dye?.c ?? PINK, dyeD: DARK,
    dyed: o.dye ? 1 : 0,
    flip: o.flip ? 1 : 0,
    glow: o.glow ?? l.glow,
    haze: [...l.haze, o.haze ?? 0],
  };
}

export const Sprite = memo(function Sprite({ name, image, light, dye, flip, haze, glow, opacity }: { name: SpriteName; image?: SkImage | SharedValue<SkImage | null>; light: Light; dye?: Dyes; flip?: boolean; haze?: number; glow?: number; opacity?: AnimatedProp<number> }) {
  const s = SPRITES[name];
  if (!image) return null;
  return (
    <Group transform={[{ translateX: s.x }, { translateY: s.y }] as Transforms3d} opacity={opacity}>
      <Rect x={0} y={0} width={s.w} height={s.h}>
        <Shader source={relit()} uniforms={lamps(light, name, { dye, flip, haze, glow })}>
          <ImageShader image={image as SkImage} tx="decal" ty="decal" />
        </Shader>
      </Rect>
    </Group>
  );
});
