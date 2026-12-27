/**
 * A canvas painted at no more than `density` pixels per point, then enlarged by
 * the screen itself, which costs nothing. Fur, water and ink look the same at
 * 2.25 as at 3 or 3.5, with half the work: smoother scrolling, a cooler phone.
 */
import { Canvas, Group } from '@shopify/react-native-skia';
import type { ReactNode } from 'react';
import { PixelRatio, View } from 'react-native';

/** Sharp enough for anything painted. */
export const SHARP = Math.min(PixelRatio.get(), 2.25);

export function Drawn({ width, height, density = SHARP, opaque, children }: { width: number; height: number; density?: number; opaque?: boolean; children: ReactNode }) {
  const q = Math.min(1, density / PixelRatio.get());
  const size = { width: Math.ceil(width * q), height: Math.ceil(height * q) };
  return (
    <View style={{ width, height, pointerEvents: 'none' }}>
      <View style={[size, q < 1 && { transform: [{ scale: 1 / q }], transformOrigin: 'top left' }]}>
        <Canvas opaque={opaque} style={size}>
          <Group transform={[{ scale: q }]}>{children}</Group>
        </Canvas>
      </View>
    </View>
  );
}
