/**
 * A drawing kept as one picture. A browser allows only a few graphics contexts
 * in all, and every new surface takes one: after some repaints of the village
 * the sea itself would go blank. So there is one surface, used again and again.
 */
import { Skia, type SkImage, type SkPicture, type SkSurface } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { type SharedValue, useSharedValue } from 'react-native-reanimated';

let surface: SkSurface | undefined;
let size = { width: 0, height: 0 };

export function useTexture(picture: SkPicture | null, want: { width: number; height: number }): SharedValue<SkImage | null> {
  const texture = useSharedValue<SkImage | null>(null);
  const { width, height } = want;
  useEffect(() => {
    if (!picture || !width || !height) return;
    if (!surface || width > size.width || height > size.height) {
      size = { width: Math.max(width, size.width), height: Math.max(height, size.height) };
      surface?.dispose();
      surface = Skia.Surface.MakeOffscreen(size.width, size.height) ?? undefined;
    }
    if (!surface) return;
    const canvas = surface.getCanvas();
    canvas.clear(Skia.Color('transparent'));
    canvas.drawPicture(picture);
    surface.flush();
    texture.set(surface.makeImageSnapshot(Skia.XYWHRect(0, 0, width, height)).makeNonTextureImage());
  }, [height, picture, texture, width]);
  return texture;
}
